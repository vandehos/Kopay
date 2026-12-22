// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.24;

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

/// @title KopayPool — one pool contract per company deposit (testnet build)
/// @notice Design (founder decisions, 18 Dec 2026; hardened 19 Dec 2026
/// after sibro's attack review proved finance alone could drain the pool
/// through the old single-person addNote):
/// - One pool per deposit, owned by the company itself. Kopay is not a
///   custodian and has no admin key and no upgrade path.
/// - Only the screened depositor address (allowlist, confirmed clean before
///   transacting) can fund the pool, and only up to the pool cap.
/// - Salary notes are commitments: keccak256(employee, amount, unlock, salt).
///   The amount is not stored in the clear; it is revealed only at claim or
///   cancellation time and verified against the commitment. The salt MUST be
///   high-entropy random (>=128 bits, never derived from payroll data), or
///   the amount can be brute-forced offline from the public commitment.
/// - Notes exist only inside a batch that two people agreed on: finance
///   proposes the batch (hash of the note list + aggregate total + count),
///   the approver — who sees the full payroll list off-chain and recomputes
///   every commitment from it — approves that exact batch, and only then can
///   finance activate exactly that list. There is no single-person addNote.
///   A note outside an approved batch cannot be created or claimed.
/// - Total obligations accounting: outstanding obligations rise when a
///   batch is approved and fall when a note is claimed/cancelled. The
///   invariant totalObligations <= pool token balance always holds, and
///   claims/cancellations against a batch can never settle more than that
///   batch's approved total. Individual amounts stay off-chain until claim.
/// - Surplus rescue: balance above outstanding obligations (for example a
///   direct transfer into the pool) can be returned to the company only,
///   only up to balance - totalObligations, and only with two people
///   (finance proposes an exact amount, approver approves that amount).
///   Employee note funds can never be touched by rescue.
/// - Notes can only be proposed/approved/activated after the deposit has
///   landed, so a pre-deposit note can never drain a later funding.
/// - No batch can brick the pool (sibro round 3): a pending batch proposal
///   can be cancelled by finance or the approver, so a garbage proposal
///   cannot block payroll forever; an approved-but-unactivated batch can be
///   cancelled by two people, releasing its obligations back to surplus,
///   and its notes can never be activated or claimed afterwards.
/// - A note can be claimed once, only by its employee, only after its unlock
///   time, to any destination address the employee chooses. Opened notes
///   never expire and the company cannot take them back.
/// - Finance can cancel only notes that have not opened yet; the amount
///   returns to the company. Deposits, note batches and cancellations all
///   need two different people (finance proposes, approver approves).
/// - Service fee 0.75% (75 bps) of the deposit goes to the fee recipient.
/// - Token accounting is measured, not assumed: the deposit records the net
///   amount actually received (balance before/after) and rejects
///   fee-on-transfer tokens whose received amount differs from the approved
///   amount, so pool accounting can never desync from the real balance.
/// - Exits are employee claim, cancellation back to the same company, and
///   the capped two-person surplus rescue above. There is no admin
///   withdrawal and no way to rescue funds backing employee notes.
contract KopayPool {
    uint256 public constant SERVICE_FEE_BPS = 75; // 0.75%
    uint256 public constant BPS_DENOMINATOR = 10_000;

    IERC20 public immutable token;
    address public immutable company; // pool owner, receives cancellations
    address public immutable finance; // screened depositor, proposes actions
    address public immutable approver; // second person, approves actions
    address public immutable feeRecipient; // Kopay service fee
    uint256 public immutable cap; // maximum deposit for this pool

    bool public deposited;
    uint256 public depositAmount; // gross approved deposit
    uint256 public netReceived; // measured amount actually received
    uint256 public pooledAmount; // netReceived minus service fee
    uint256 public serviceFeePaid;
    uint256 public pendingDeposit;

    struct Note {
        address employee;
        uint64 unlockTime;
        bool claimed;
        bool cancelled;
        bool cancelProposed;
        bytes32 batchHash;
    }

    struct NoteBatch {
        uint256 totalAmount; // aggregate obligations of this batch
        uint256 noteCount;
        uint256 settledAmount; // claimed + cancelled against this batch
        bool proposed;
        bool approved;
        bool activated;
        bool cancelled; // approved batch cancelled by two people, tombstoned
        address cancelProposer; // who proposed cancelling an approved batch
    }

    mapping(bytes32 => Note) public notes;
    bytes32[] public noteCommitments;
    mapping(bytes32 => NoteBatch) public noteBatches;
    bytes32 public pendingBatchHash;
    uint256 public totalObligations; // outstanding approved obligations
    uint256 public pendingRescue;

    uint256 private _lock = 1;

    event DepositProposed(uint256 amount);
    event DepositProposalCancelled(uint256 amount);
    event DepositApproved(uint256 amount, uint256 serviceFee, uint256 pooled);
    event NoteBatchProposed(bytes32 indexed batchHash, uint256 totalAmount, uint256 noteCount);
    event NoteBatchApproved(bytes32 indexed batchHash, uint256 totalAmount, uint256 noteCount);
    event NoteBatchProposalCancelled(bytes32 indexed batchHash);
    event NoteBatchCancelProposed(bytes32 indexed batchHash, address indexed proposer);
    event NoteBatchCancelled(bytes32 indexed batchHash, uint256 totalAmount, uint256 noteCount);
    event NoteBatchActivated(bytes32 indexed batchHash, uint256 noteCount);
    event NoteAdded(bytes32 indexed commitment, address indexed employee, uint64 unlockTime);
    event Claimed(bytes32 indexed commitment, address indexed employee, address indexed to, uint256 amount);
    event CancelProposed(bytes32 indexed commitment);
    event Cancelled(bytes32 indexed commitment, uint256 amount);
    event SurplusRescueProposed(uint256 amount);
    event SurplusRescueProposalCancelled(uint256 amount);
    event SurplusRescued(address indexed company, uint256 amount);

    modifier onlyFinance() {
        require(msg.sender == finance, "only finance");
        _;
    }

    modifier onlyApprover() {
        require(msg.sender == approver, "only approver");
        _;
    }

    modifier nonReentrant() {
        require(_lock == 1, "reentrant");
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(
        address token_,
        address company_,
        address finance_,
        address approver_,
        address feeRecipient_,
        uint256 cap_
    ) {
        require(token_ != address(0), "token zero");
        require(company_ != address(0), "company zero");
        require(finance_ != address(0), "finance zero");
        require(approver_ != address(0), "approver zero");
        require(feeRecipient_ != address(0), "fee recipient zero");
        require(finance_ != approver_, "two people required");
        require(cap_ > 0, "cap zero");
        token = IERC20(token_);
        company = company_;
        finance = finance_;
        approver = approver_;
        feeRecipient = feeRecipient_;
        cap = cap_;
    }

    // --- SafeERC20-style transfers: tolerate no-return tokens, and measure
    // the pool's own balance delta so fee-on-transfer behaviour is caught.

    function _callToken(bytes memory data) internal returns (bool) {
        (bool success, bytes memory returndata) = address(token).call(data);
        if (!success) return false;
        if (returndata.length == 0) return true; // no-return token (old USDT style)
        return abi.decode(returndata, (bool));
    }

    /// @dev Transfer `amount` out of the pool; revert unless the pool balance
    /// drops by exactly `amount` (rejects fee-on-transfer desync).
    function _transferExact(address to, uint256 amount) internal {
        uint256 before = token.balanceOf(address(this));
        require(_callToken(abi.encodeCall(IERC20.transfer, (to, amount))), "transfer failed");
        require(before - token.balanceOf(address(this)) == amount, "fee-on-transfer unsupported");
    }

    // --- Deposit: finance proposes, approver approves the exact amount.

    /// @notice Finance (the screened depositor) proposes the single deposit
    /// for this pool. Amount must respect the pool cap. A pending proposal
    /// cannot be silently overwritten (TOCTOU): finance must cancel it
    /// explicitly first, and the approver approves an explicit amount.
    function proposeDeposit(uint256 amount) external onlyFinance {
        require(!deposited, "already deposited");
        require(pendingDeposit == 0, "pending deposit exists");
        require(amount > 0, "amount zero");
        require(amount <= cap, "over pool cap");
        pendingDeposit = amount;
        emit DepositProposed(amount);
    }

    function cancelDepositProposal() external onlyFinance {
        require(!deposited, "already deposited");
        uint256 amount = pendingDeposit;
        require(amount > 0, "no pending deposit");
        pendingDeposit = 0;
        emit DepositProposalCancelled(amount);
    }

    /// @notice Second person approves the exact proposed amount; funds move
    /// from finance, 0.75% service fee to Kopay, the rest stays in this
    /// company-owned pool. The received amount is measured before/after and
    /// must equal the approved amount (fee-on-transfer tokens are rejected).
    function approveDeposit(uint256 expectedAmount) external onlyApprover nonReentrant {
        require(!deposited, "already deposited");
        uint256 amount = pendingDeposit;
        require(amount > 0, "no pending deposit");
        require(expectedAmount == amount, "amount mismatch");
        deposited = true;
        depositAmount = amount;
        pendingDeposit = 0;
        uint256 balanceBefore = token.balanceOf(address(this));
        require(
            _callToken(abi.encodeCall(IERC20.transferFrom, (finance, address(this), amount))),
            "deposit transfer failed"
        );
        uint256 received = token.balanceOf(address(this)) - balanceBefore;
        require(received == amount, "fee-on-transfer unsupported");
        netReceived = received;
        uint256 fee = (amount * SERVICE_FEE_BPS) / BPS_DENOMINATOR;
        serviceFeePaid = fee;
        pooledAmount = received - fee;
        if (fee > 0) {
            _transferExact(feeRecipient, fee);
        }
        emit DepositApproved(amount, fee, pooledAmount);
    }

    // --- Note batches: two people, aggregate accounting, after deposit only.

    /// @notice Hash binding a batch to its exact note list. Individual
    /// amounts are NOT in this hash's inputs on-chain; they stay in the
    /// commitments, and the approver verifies each commitment against the
    /// payroll list off-chain before approving.
    function batchHashFor(
        bytes32[] calldata commitments,
        address[] calldata employees,
        uint64[] calldata unlockTimes
    ) public pure returns (bytes32) {
        return keccak256(abi.encode(commitments, employees, unlockTimes));
    }

    /// @notice Finance proposes a note batch after the deposit has landed.
    /// `totalAmount` is the aggregate of the batch's salary notes; it is
    /// checked against the pooled balance here and again at approval.
    function proposeNoteBatch(bytes32 batchHash, uint256 totalAmount, uint256 count)
        external
        onlyFinance
    {
        require(deposited, "not deposited");
        require(batchHash != bytes32(0), "batch hash zero");
        require(pendingBatchHash == bytes32(0), "pending batch exists");
        require(!noteBatches[batchHash].proposed, "batch exists");
        require(count > 0, "batch empty");
        require(totalAmount > 0, "total zero");
        require(totalObligations + totalAmount <= token.balanceOf(address(this)), "obligations exceed pool");
        noteBatches[batchHash] = NoteBatch({
            totalAmount: totalAmount,
            noteCount: count,
            settledAmount: 0,
            proposed: true,
            approved: false,
            activated: false,
            cancelled: false,
            cancelProposer: address(0)
        });
        pendingBatchHash = batchHash;
        emit NoteBatchProposed(batchHash, totalAmount, count);
    }

    /// @notice Approver approves the exact batch finance proposed: same hash,
    /// same aggregate total, same count. Only now do the batch's obligations
    /// count against the pool, and only this exact list can be activated.
    function approveNoteBatch(bytes32 batchHash, uint256 totalAmount, uint256 count)
        external
        onlyApprover
    {
        require(deposited, "not deposited");
        require(batchHash == pendingBatchHash, "not pending batch");
        NoteBatch storage batch = noteBatches[batchHash];
        require(batch.proposed && !batch.approved, "batch not approvable");
        require(totalAmount == batch.totalAmount, "total mismatch");
        require(count == batch.noteCount, "count mismatch");
        require(totalObligations + totalAmount <= token.balanceOf(address(this)), "obligations exceed pool");
        batch.approved = true;
        totalObligations += totalAmount;
        pendingBatchHash = bytes32(0);
        emit NoteBatchApproved(batchHash, totalAmount, count);
    }

    /// @notice Cancel the pending (not yet approved) batch proposal. Either
    /// finance or the approver can do this, so a garbage or mistaken
    /// proposal by finance alone can never block this pool's payroll
    /// forever ("pending batch exists" with no exit — sibro round 3).
    /// The proposal is wiped, so the same list may be proposed again
    /// cleanly; no obligations were ever booked for a pending batch.
    function cancelNoteBatchProposal(bytes32 batchHash) external {
        require(msg.sender == finance || msg.sender == approver, "only finance or approver");
        require(batchHash != bytes32(0) && batchHash == pendingBatchHash, "not pending batch");
        NoteBatch storage batch = noteBatches[batchHash];
        require(batch.proposed && !batch.approved, "batch not pending");
        delete noteBatches[batchHash];
        pendingBatchHash = bytes32(0);
        emit NoteBatchProposalCancelled(batchHash);
    }

    /// @notice First of two people proposes cancelling an approved but
    /// not-yet-activated batch (e.g. it can never be activated because the
    /// approved count does not match the list). Without this exit its
    /// obligations would stay locked in totalObligations forever.
    function proposeApprovedNoteBatchCancel(bytes32 batchHash) external {
        require(msg.sender == finance || msg.sender == approver, "only finance or approver");
        NoteBatch storage batch = noteBatches[batchHash];
        require(batch.approved, "batch not approved");
        require(!batch.activated, "batch already activated");
        require(!batch.cancelled, "batch already cancelled");
        require(batch.cancelProposer == address(0), "batch cancel already proposed");
        batch.cancelProposer = msg.sender;
        emit NoteBatchCancelProposed(batchHash, msg.sender);
    }

    /// @notice Second person approves cancelling the approved batch, naming
    /// the exact total and count. The batch's obligations are released
    /// back to surplus and the batch is tombstoned: its notes can never be
    /// activated or claimed, and the same hash can never be re-proposed.
    function approveApprovedNoteBatchCancel(bytes32 batchHash, uint256 totalAmount, uint256 count)
        external
    {
        require(msg.sender == finance || msg.sender == approver, "only finance or approver");
        NoteBatch storage batch = noteBatches[batchHash];
        require(batch.cancelProposer != address(0), "batch cancel not proposed");
        require(msg.sender != batch.cancelProposer, "two people required");
        require(batch.approved, "batch not approved");
        require(!batch.activated, "batch already activated");
        require(!batch.cancelled, "batch already cancelled");
        require(totalAmount == batch.totalAmount, "total mismatch");
        require(count == batch.noteCount, "count mismatch");
        batch.cancelled = true;
        batch.cancelProposer = address(0);
        totalObligations -= batch.totalAmount;
        emit NoteBatchCancelled(batchHash, totalAmount, count);
    }

    /// @notice Finance activates exactly the approved list. The recomputed
    /// hash must equal the approved batch hash, so no note outside the
    /// approved batch can be created — and there is no other way to create
    /// a note at all.
    function activateNoteBatch(
        bytes32[] calldata commitments,
        address[] calldata employees,
        uint64[] calldata unlockTimes
    ) external onlyFinance {
        require(deposited, "not deposited");
        require(
            commitments.length == employees.length && commitments.length == unlockTimes.length,
            "length mismatch"
        );
        bytes32 batchHash = batchHashFor(commitments, employees, unlockTimes);
        NoteBatch storage batch = noteBatches[batchHash];
        require(batch.approved, "batch not approved");
        require(!batch.cancelled, "batch cancelled");
        require(!batch.activated, "batch already activated");
        require(commitments.length == batch.noteCount, "count mismatch");
        batch.activated = true;
        for (uint256 i = 0; i < commitments.length; i++) {
            require(employees[i] != address(0), "employee zero");
            require(notes[commitments[i]].employee == address(0), "note exists");
            notes[commitments[i]] = Note({
                employee: employees[i],
                unlockTime: unlockTimes[i],
                claimed: false,
                cancelled: false,
                cancelProposed: false,
                batchHash: batchHash
            });
            noteCommitments.push(commitments[i]);
            emit NoteAdded(commitments[i], employees[i], unlockTimes[i]);
        }
        emit NoteBatchActivated(batchHash, commitments.length);
    }

    function commitmentFor(address employee, uint256 amount, uint64 unlockTime, bytes32 salt)
        public
        pure
        returns (bytes32)
    {
        return keccak256(abi.encode(employee, amount, unlockTime, salt));
    }

    /// @dev A settlement (claim or cancellation) can never push a batch past
    /// its approved aggregate total.
    function _settle(bytes32 batchHash, uint256 amount) internal {
        NoteBatch storage batch = noteBatches[batchHash];
        require(batch.approved && batch.activated && !batch.cancelled, "batch not active");
        require(batch.settledAmount + amount <= batch.totalAmount, "exceeds batch total");
        batch.settledAmount += amount;
        totalObligations -= amount;
    }

    /// @notice Employee claims an opened note once, to any address.
    function claim(bytes32 commitment, uint256 amount, bytes32 salt, address to)
        external
        nonReentrant
    {
        require(deposited, "not deposited");
        Note storage note = notes[commitment];
        require(note.employee != address(0), "unknown note");
        require(msg.sender == note.employee, "only note owner");
        require(to != address(0), "to zero");
        require(amount > 0, "amount zero");
        require(block.timestamp >= note.unlockTime, "note locked");
        require(!note.claimed, "already claimed");
        require(!note.cancelled, "note cancelled");
        require(
            commitmentFor(note.employee, amount, note.unlockTime, salt) == commitment,
            "commitment mismatch"
        );
        note.claimed = true;
        _settle(note.batchHash, amount);
        _transferExact(to, amount);
        emit Claimed(commitment, note.employee, to, amount);
    }

    /// @notice Finance proposes cancelling a note that has not opened yet
    /// (e.g. employee resigned). Opened notes can never be cancelled.
    function proposeCancel(bytes32 commitment) external onlyFinance {
        Note storage note = notes[commitment];
        require(note.employee != address(0), "unknown note");
        require(block.timestamp < note.unlockTime, "note already open");
        require(!note.claimed, "already claimed");
        require(!note.cancelled, "already cancelled");
        require(!note.cancelProposed, "cancel already proposed");
        note.cancelProposed = true;
        emit CancelProposed(commitment);
    }

    /// @notice Second person approves the cancellation; amount returns to
    /// the company that owns this pool.
    function approveCancel(bytes32 commitment, uint256 amount, bytes32 salt)
        external
        onlyApprover
        nonReentrant
    {
        Note storage note = notes[commitment];
        require(note.cancelProposed, "cancel not proposed");
        require(block.timestamp < note.unlockTime, "note already open");
        require(!note.claimed, "already claimed");
        require(!note.cancelled, "already cancelled");
        require(amount > 0, "amount zero");
        require(
            commitmentFor(note.employee, amount, note.unlockTime, salt) == commitment,
            "commitment mismatch"
        );
        note.cancelled = true;
        _settle(note.batchHash, amount);
        _transferExact(company, amount);
        emit Cancelled(commitment, amount);
    }

    /// @notice Balance not backing any outstanding employee note.
    function surplus() public view returns (uint256) {
        uint256 balance = token.balanceOf(address(this));
        return balance > totalObligations ? balance - totalObligations : 0;
    }

    /// @notice Finance proposes rescuing surplus (e.g. a direct transfer
    /// into the pool) back to the company. The amount can never exceed
    /// balance - totalObligations, so employee note funds are untouchable.
    /// A pending proposal cannot be silently overwritten.
    function proposeSurplusRescue(uint256 amount) external onlyFinance {
        require(deposited, "not deposited");
        require(pendingRescue == 0, "pending rescue exists");
        require(amount > 0, "amount zero");
        require(amount <= surplus(), "exceeds surplus");
        pendingRescue = amount;
        emit SurplusRescueProposed(amount);
    }

    function cancelSurplusRescueProposal() external onlyFinance {
        uint256 amount = pendingRescue;
        require(amount > 0, "no pending rescue");
        pendingRescue = 0;
        emit SurplusRescueProposalCancelled(amount);
    }

    /// @notice Approver approves the exact proposed rescue amount. The cap
    /// is rechecked at approval time (TOCTOU), funds go only to the
    /// immutable company address, and finance cannot approve alone.
    function approveSurplusRescue(uint256 expectedAmount) external onlyApprover nonReentrant {
        require(deposited, "not deposited");
        uint256 amount = pendingRescue;
        require(amount > 0, "no pending rescue");
        require(expectedAmount == amount, "amount mismatch");
        require(amount <= surplus(), "exceeds surplus");
        pendingRescue = 0;
        _transferExact(company, amount);
        emit SurplusRescued(company, amount);
    }

    function noteCount() external view returns (uint256) {
        return noteCommitments.length;
    }

    function poolBalance() external view returns (uint256) {
        return token.balanceOf(address(this));
    }
}

/// @title KopayPoolFactory — audited template, one new pool per deposit.
/// Every pool is an identical copy of the same template; the template is
/// audited once, pools are verified by their code fingerprint. A pool can
/// only be registered by the company itself (msg.sender == company); the
/// finance parameter is a free input, never proof of authorization, so a
/// stranger cannot name itself finance to spoof the registry with a pool in
/// someone else's name. UIs should still verify a pool with verifyPool()
/// instead of trusting the registry.
contract KopayPoolFactory {
    address[] public pools;
    mapping(address => address[]) public poolsOfCompany;
    mapping(address => bool) public isKopayPool;

    event PoolCreated(address indexed company, address indexed pool, address finance, uint256 cap);

    function createPool(
        address token,
        address company,
        address finance,
        address approver,
        address feeRecipient,
        uint256 cap
    ) external returns (address pool) {
        require(msg.sender == company, "only company");
        KopayPool created = new KopayPool(token, company, finance, approver, feeRecipient, cap);
        pool = address(created);
        pools.push(pool);
        poolsOfCompany[company].push(pool);
        isKopayPool[pool] = true;
        emit PoolCreated(company, pool, finance, cap);
    }

    /// @notice Verify a pool really came from this factory and really carries
    /// the expected immutable rules — never trust the registry alone.
    function verifyPool(
        address pool,
        address token,
        address company,
        address finance,
        address approver,
        address feeRecipient,
        uint256 cap
    ) external view returns (bool) {
        if (!isKopayPool[pool]) return false;
        KopayPool p = KopayPool(pool);
        return address(p.token()) == token && p.company() == company && p.finance() == finance
            && p.approver() == approver && p.feeRecipient() == feeRecipient && p.cap() == cap;
    }

    function poolCount() external view returns (uint256) {
        return pools.length;
    }

    function companyPoolCount(address company) external view returns (uint256) {
        return poolsOfCompany[company].length;
    }
}
