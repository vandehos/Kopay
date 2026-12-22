// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.24;

import {KopayPool, KopayPoolFactory} from "../src/KopayPool.sol";
import {MockUSDT} from "../src/MockUSDT.sol";

interface Vm {
    function prank(address sender) external;
    function warp(uint256 timestamp) external;
    function expectRevert() external;
}

contract KopayPoolTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    MockUSDT token;
    KopayPool pool;

    address company = address(0xC001);
    address finance = address(0xF001);
    address approver = address(0xA001);
    address feeRecipient = address(0xFE01);
    address employeeA = address(0xE001);
    address employeeB = address(0xE002);
    address stranger = address(0xBAD1);

    uint256 constant CAP = 20_000e6;
    uint256 constant DEPOSIT = 10_000e6;
    uint64 unlockOpen;
    uint64 unlockLocked;

    bytes32 saltA = bytes32(uint256(111));
    bytes32 saltB = bytes32(uint256(222));
    uint256 amountA = 3_000e6;
    uint256 amountB = 2_400e6;
    bytes32 commitmentA;
    bytes32 commitmentB;

    function setUp() public {
        vm.warp(1_800_000_000);
        unlockOpen = uint64(block.timestamp); // already open
        unlockLocked = uint64(block.timestamp + 30 days); // next month
        token = new MockUSDT();
        pool = new KopayPool(address(token), company, finance, approver, feeRecipient, CAP);
        token.mint(finance, 100_000e6);
        commitmentA = pool.commitmentFor(employeeA, amountA, unlockOpen, saltA);
        commitmentB = pool.commitmentFor(employeeB, amountB, unlockLocked, saltB);
    }

    function _batchArrays()
        internal
        view
        returns (bytes32[] memory commitments, address[] memory employees, uint64[] memory unlocks)
    {
        commitments = new bytes32[](2);
        commitments[0] = commitmentA;
        commitments[1] = commitmentB;
        employees = new address[](2);
        employees[0] = employeeA;
        employees[1] = employeeB;
        unlocks = new uint64[](2);
        unlocks[0] = unlockOpen;
        unlocks[1] = unlockLocked;
    }

    function _depositOnly() internal {
        vm.prank(finance);
        token.approve(address(pool), DEPOSIT);
        vm.prank(finance);
        pool.proposeDeposit(DEPOSIT);
        vm.prank(approver);
        pool.approveDeposit(DEPOSIT);
    }

    function _fundPool() internal {
        _depositOnly();
        (bytes32[] memory commitments, address[] memory employees, uint64[] memory unlocks) =
            _batchArrays();
        bytes32 batchHash = pool.batchHashFor(commitments, employees, unlocks);
        vm.prank(finance);
        pool.proposeNoteBatch(batchHash, amountA + amountB, 2);
        vm.prank(approver);
        pool.approveNoteBatch(batchHash, amountA + amountB, 2);
        vm.prank(finance);
        pool.activateNoteBatch(commitments, employees, unlocks);
    }

    function testDepositAndServiceFee() public {
        _fundPool();
        // 0.75% of 10,000 = 75
        require(token.balanceOf(feeRecipient) == 75e6, "fee 0.75%");
        require(pool.poolBalance() == DEPOSIT - 75e6, "pool balance");
        require(pool.deposited(), "deposited flag");
    }

    function testCapRejected() public {
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeDeposit(CAP + 1);
    }

    function testUnscreenedDepositorRejected() public {
        vm.prank(stranger);
        vm.expectRevert();
        pool.proposeDeposit(1_000e6);
    }

    function testTwoPersonDepositRequired() public {
        vm.prank(finance);
        token.approve(address(pool), DEPOSIT);
        vm.prank(finance);
        pool.proposeDeposit(DEPOSIT);
        // Finance alone cannot approve own deposit.
        vm.prank(finance);
        vm.expectRevert();
        pool.approveDeposit(DEPOSIT);
    }

    function testClaimOpenNoteToFreeAddress() public {
        _fundPool();
        address dest = address(0xD001);
        vm.prank(employeeA);
        pool.claim(commitmentA, amountA, saltA, dest);
        require(token.balanceOf(dest) == amountA, "claimed amount");
    }

    function testClaimLockedNoteRejected() public {
        _fundPool();
        vm.prank(employeeB);
        vm.expectRevert();
        pool.claim(commitmentB, amountB, saltB, employeeB);
    }

    function testDoubleClaimRejected() public {
        _fundPool();
        vm.prank(employeeA);
        pool.claim(commitmentA, amountA, saltA, employeeA);
        vm.prank(employeeA);
        vm.expectRevert();
        pool.claim(commitmentA, amountA, saltA, employeeA);
    }

    function testStrangerClaimRejected() public {
        _fundPool();
        vm.prank(stranger);
        vm.expectRevert();
        pool.claim(commitmentA, amountA, saltA, stranger);
    }

    function testWrongAmountClaimRejected() public {
        _fundPool();
        vm.prank(employeeA);
        vm.expectRevert();
        pool.claim(commitmentA, amountA + 1, saltA, employeeA);
    }

    function testCancelUnopenedReturnsToCompany() public {
        _fundPool();
        vm.prank(finance);
        pool.proposeCancel(commitmentB);
        vm.prank(approver);
        pool.approveCancel(commitmentB, amountB, saltB);
        require(token.balanceOf(company) == amountB, "returned to company");
        // Cancelled note can never be claimed, even after unlock.
        vm.warp(block.timestamp + 31 days);
        vm.prank(employeeB);
        vm.expectRevert();
        pool.claim(commitmentB, amountB, saltB, employeeB);
    }

    function testCancelOpenNoteRejected() public {
        _fundPool();
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeCancel(commitmentA);
    }

    function testOpenedNoteNeverExpires() public {
        _fundPool();
        vm.warp(block.timestamp + 365 days);
        vm.prank(employeeA);
        pool.claim(commitmentA, amountA, saltA, employeeA);
        require(token.balanceOf(employeeA) == amountA, "late claim ok");
    }

    function testFactoryOnePoolPerDeposit() public {
        KopayPoolFactory factory = new KopayPoolFactory();
        vm.prank(company);
        address p1 = factory.createPool(address(token), company, finance, approver, feeRecipient, CAP);
        vm.prank(company);
        address p2 = factory.createPool(address(token), company, finance, approver, feeRecipient, CAP);
        require(p1 != p2, "distinct pools");
        require(factory.companyPoolCount(company) == 2, "two pools");
    }

    // --- Regression tests for sibro's attack review (19 Dec 2026) ---

    /// X01: finance alone could addNote for itself = whole pool and drain
    /// 9,925 -> 0. Now there is no addNote; an unapproved batch cannot be
    /// activated, finance cannot approve its own batch, and a note outside
    /// an approved batch is unknown to claim.
    function testX01FinanceAloneCannotCreateNoteOrDrain() public {
        _depositOnly();
        uint256 pooled = pool.poolBalance();
        bytes32 saltSelf = bytes32(uint256(999));
        bytes32 selfCommitment = pool.commitmentFor(finance, pooled, unlockOpen, saltSelf);
        bytes32[] memory commitments = new bytes32[](1);
        commitments[0] = selfCommitment;
        address[] memory employees = new address[](1);
        employees[0] = finance;
        uint64[] memory unlocks = new uint64[](1);
        unlocks[0] = unlockOpen;
        bytes32 batchHash = pool.batchHashFor(commitments, employees, unlocks);
        // Finance proposes a batch paying itself the whole pool...
        vm.prank(finance);
        pool.proposeNoteBatch(batchHash, pooled, 1);
        // ...but cannot approve it alone...
        vm.prank(finance);
        vm.expectRevert();
        pool.approveNoteBatch(batchHash, pooled, 1);
        // ...cannot activate it without approval...
        vm.prank(finance);
        vm.expectRevert();
        pool.activateNoteBatch(commitments, employees, unlocks);
        // ...and the note does not exist to claim.
        vm.prank(finance);
        vm.expectRevert();
        pool.claim(selfCommitment, pooled, saltSelf, finance);
        require(pool.poolBalance() == pooled, "pool untouched");
    }

    /// X01 variant: approver approves a different total than proposed.
    function testBatchApprovalMustMatchProposal() public {
        _depositOnly();
        (bytes32[] memory commitments, address[] memory employees, uint64[] memory unlocks) =
            _batchArrays();
        bytes32 batchHash = pool.batchHashFor(commitments, employees, unlocks);
        vm.prank(finance);
        pool.proposeNoteBatch(batchHash, amountA + amountB, 2);
        vm.prank(approver);
        vm.expectRevert();
        pool.approveNoteBatch(batchHash, amountA + amountB + 1, 2);
        vm.prank(approver);
        vm.expectRevert();
        pool.approveNoteBatch(batchHash, amountA + amountB, 3);
    }

    /// X02: total obligations exceeding the pool are rejected, including
    /// cumulatively across batches, and a claim above the approved batch
    /// total reverts even if its commitment matches.
    function testX02ObligationsCannotExceedPool() public {
        _depositOnly();
        uint256 pooled = pool.poolBalance(); // 9,925
        (bytes32[] memory commitments, address[] memory employees, uint64[] memory unlocks) =
            _batchArrays();
        bytes32 batchHash = pool.batchHashFor(commitments, employees, unlocks);
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeNoteBatch(batchHash, pooled + 1, 2);
        // Legit batch 5,400 approved; a second batch pushing the cumulative
        // total over 9,925 is rejected.
        vm.prank(finance);
        pool.proposeNoteBatch(batchHash, amountA + amountB, 2);
        vm.prank(approver);
        pool.approveNoteBatch(batchHash, amountA + amountB, 2);
        vm.prank(finance);
        pool.activateNoteBatch(commitments, employees, unlocks);
        bytes32[] memory c2 = new bytes32[](1);
        c2[0] = pool.commitmentFor(stranger, pooled, unlockOpen, bytes32(uint256(7)));
        address[] memory e2 = new address[](1);
        e2[0] = stranger;
        uint64[] memory u2 = new uint64[](1);
        u2[0] = unlockOpen;
        bytes32 batch2 = pool.batchHashFor(c2, e2, u2);
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeNoteBatch(batch2, pooled - (amountA + amountB) + 1, 1);
        require(pool.totalObligations() == amountA + amountB, "obligations capped");
    }

    function testClaimAboveBatchTotalReverts() public {
        _depositOnly();
        // Batch approved total is small, but the commitment inside it is for
        // the whole pool (approver fooled off-chain): claim still capped.
        uint256 pooled = pool.poolBalance();
        bytes32 salt = bytes32(uint256(4242));
        bytes32 big = pool.commitmentFor(employeeA, pooled, unlockOpen, salt);
        bytes32[] memory commitments = new bytes32[](1);
        commitments[0] = big;
        address[] memory employees = new address[](1);
        employees[0] = employeeA;
        uint64[] memory unlocks = new uint64[](1);
        unlocks[0] = unlockOpen;
        bytes32 batchHash = pool.batchHashFor(commitments, employees, unlocks);
        vm.prank(finance);
        pool.proposeNoteBatch(batchHash, amountA, 1);
        vm.prank(approver);
        pool.approveNoteBatch(batchHash, amountA, 1);
        vm.prank(finance);
        pool.activateNoteBatch(commitments, employees, unlocks);
        vm.prank(employeeA);
        vm.expectRevert();
        pool.claim(big, pooled, salt, employeeA);
        require(pool.poolBalance() == pooled, "pool untouched");
    }

    /// X12: notes before deposit (unlock=0, for a stranger) could drain the
    /// pool once funded. Now batch proposal/activation before deposit
    /// revert, and the note stays unknown after funding.
    function testX12PreDepositNoteCannotDrain() public {
        bytes32 salt = bytes32(uint256(31337));
        bytes32 early = pool.commitmentFor(stranger, 9_925e6, 0, salt);
        bytes32[] memory commitments = new bytes32[](1);
        commitments[0] = early;
        address[] memory employees = new address[](1);
        employees[0] = stranger;
        uint64[] memory unlocks = new uint64[](1);
        unlocks[0] = 0;
        bytes32 batchHash = pool.batchHashFor(commitments, employees, unlocks);
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeNoteBatch(batchHash, 9_925e6, 1);
        vm.prank(finance);
        vm.expectRevert();
        pool.activateNoteBatch(commitments, employees, unlocks);
        _fundPool();
        vm.prank(stranger);
        vm.expectRevert();
        pool.claim(early, 9_925e6, salt, stranger);
        require(pool.poolBalance() == DEPOSIT - 75e6, "pool untouched");
    }

    /// X03: pendingDeposit could be overwritten 1,000 -> 10,000 before the
    /// approver approved with no amount argument. Now overwriting reverts
    /// and approval must name the exact amount.
    function testX03PendingDepositCannotBeOverwritten() public {
        vm.prank(finance);
        token.approve(address(pool), DEPOSIT);
        vm.prank(finance);
        pool.proposeDeposit(1_000e6);
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeDeposit(DEPOSIT);
        vm.prank(approver);
        vm.expectRevert();
        pool.approveDeposit(DEPOSIT);
        vm.prank(approver);
        pool.approveDeposit(1_000e6);
        require(pool.depositAmount() == 1_000e6, "exact amount deposited");
    }

    /// X04: anyone could register a pool in any company's name with the
    /// attacker's feeRecipient. The first guard (company || finance) was
    /// bypassable: finance is a free parameter, so a stranger named itself
    /// finance and registered a pool in the victim company's name (proven
    /// by sibro on a local fork of the deployed factory). Now only the
    /// company itself (msg.sender == company) can register, and verifyPool
    /// binds the registry entry to the immutable rules.
    function testX04FactoryRegistryCannotBeSpoofed() public {
        KopayPoolFactory factory = new KopayPoolFactory();
        // Stranger naming itself finance, company = victim: revert.
        vm.prank(stranger);
        vm.expectRevert();
        factory.createPool(address(token), company, stranger, approver, stranger, CAP);
        // The real finance, but not the company: revert.
        vm.prank(finance);
        vm.expectRevert();
        factory.createPool(address(token), company, finance, approver, feeRecipient, CAP);
        require(factory.companyPoolCount(company) == 0, "no spoofed pool");
        // The company itself: succeeds.
        vm.prank(company);
        address p = factory.createPool(address(token), company, finance, approver, feeRecipient, CAP);
        require(
            factory.verifyPool(p, address(token), company, finance, approver, feeRecipient, CAP),
            "legit pool verifies"
        );
        require(
            !factory.verifyPool(p, address(token), company, finance, approver, stranger, CAP),
            "wrong fee recipient fails"
        );
        require(
            !factory.verifyPool(stranger, address(token), company, finance, approver, feeRecipient, CAP),
            "non-pool fails"
        );
    }

    /// X05: fee-on-transfer token desync. Deposit measures net received and
    /// rejects a token that delivers less than the approved amount.
    function testFeeOnTransferDepositRejected() public {
        FeeToken feeToken = new FeeToken();
        KopayPool feePool =
            new KopayPool(address(feeToken), company, finance, approver, feeRecipient, CAP);
        feeToken.mint(finance, 100_000e6);
        vm.prank(finance);
        feeToken.approve(address(feePool), DEPOSIT);
        vm.prank(finance);
        feePool.proposeDeposit(DEPOSIT);
        vm.prank(approver);
        vm.expectRevert();
        feePool.approveDeposit(DEPOSIT);
        require(!feePool.deposited(), "deposit rolled back");
        require(feeToken.balanceOf(address(feePool)) == 0, "no desync balance");
    }
    // --- Surplus rescue (sibro suggestion 7) ---

    function testSurplusRescueTwoPersonExactAmount() public {
        _fundPool();
        // Direct transfer into the pool creates surplus above obligations.
        vm.prank(finance);
        token.transfer(address(pool), 5_000e6);
        require(pool.surplus() == pool.poolBalance() - pool.totalObligations(), "surplus formula");
        uint256 surplus = pool.surplus();
        // Cannot propose more than balance - totalObligations.
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeSurplusRescue(surplus + 1);
        vm.prank(finance);
        pool.proposeSurplusRescue(5_000e6);
        // Pending proposal cannot be overwritten.
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeSurplusRescue(1);
        // Finance alone cannot approve; approver must name exact amount.
        vm.prank(finance);
        vm.expectRevert();
        pool.approveSurplusRescue(5_000e6);
        vm.prank(approver);
        vm.expectRevert();
        pool.approveSurplusRescue(5_000e6 - 1);
        vm.prank(approver);
        pool.approveSurplusRescue(5_000e6);
        require(token.balanceOf(company) == 5_000e6, "rescued to company only");
        require(pool.totalObligations() == amountA + amountB, "obligations untouched");
        // Employee notes still fully backed and claimable.
        vm.prank(employeeA);
        pool.claim(commitmentA, amountA, saltA, employeeA);
        require(token.balanceOf(employeeA) == amountA, "claim after rescue");
    }

    function testSurplusRescueCannotTouchEmployeeNotes() public {
        _fundPool();
        vm.prank(employeeA);
        pool.claim(commitmentA, amountA, saltA, employeeA);
        // Outstanding obligation is now only B (2,400); rescue every unit of
        // surplus and B must still be paid in full after unlock.
        require(pool.totalObligations() == amountB, "obligations fall on claim");
        uint256 surplus = pool.surplus();
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeSurplusRescue(surplus + 1);
        vm.prank(finance);
        pool.proposeSurplusRescue(surplus);
        vm.prank(approver);
        pool.approveSurplusRescue(surplus);
        require(pool.poolBalance() == amountB, "only note funds remain");
        vm.warp(block.timestamp + 31 days);
        vm.prank(employeeB);
        pool.claim(commitmentB, amountB, saltB, employeeB);
        require(token.balanceOf(employeeB) == amountB, "B paid in full");
        require(pool.totalObligations() == 0, "obligations settled");
        require(pool.poolBalance() == 0, "pool empty");
    }

    function testSurplusRescueProposalCancelAndStrangerRejected() public {
        _fundPool();
        vm.prank(stranger);
        vm.expectRevert();
        pool.proposeSurplusRescue(1);
        vm.prank(finance);
        pool.proposeSurplusRescue(1_000e6);
        vm.prank(finance);
        pool.cancelSurplusRescueProposal();
        vm.prank(approver);
        vm.expectRevert();
        pool.approveSurplusRescue(1_000e6);
    }

    // --- Regression tests for sibro round 3 (19 Dec 2026): pending and
    // approved batches had no cancel, so finance alone could brick payroll.

    /// R3-1: finance alone proposes a garbage pending batch; the legit
    /// batch then reverts "pending batch exists" forever. Now finance or
    /// the approver can cancel the pending proposal and payroll proceeds.
    function testR3PendingGarbageBatchCancelledThenLegitBatchRuns() public {
        _depositOnly();
        bytes32 garbage = keccak256("garbage batch");
        vm.prank(finance);
        pool.proposeNoteBatch(garbage, 1, 1);
        // Legit payroll batch is blocked while garbage is pending...
        (bytes32[] memory commitments, address[] memory employees, uint64[] memory unlocks) =
            _batchArrays();
        bytes32 legitHash = pool.batchHashFor(commitments, employees, unlocks);
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeNoteBatch(legitHash, amountA + amountB, 2);
        // ...a stranger cannot cancel it...
        vm.prank(stranger);
        vm.expectRevert();
        pool.cancelNoteBatchProposal(garbage);
        // ...but the approver can.
        vm.prank(approver);
        pool.cancelNoteBatchProposal(garbage);
        require(pool.pendingBatchHash() == bytes32(0), "pending cleared");
        // Finance can also cancel its own mistaken proposal.
        vm.prank(finance);
        pool.proposeNoteBatch(garbage, 1, 1);
        vm.prank(finance);
        pool.cancelNoteBatchProposal(garbage);
        require(pool.pendingBatchHash() == bytes32(0), "pending cleared by finance");
        // Legit batch now runs end to end.
        vm.prank(finance);
        pool.proposeNoteBatch(legitHash, amountA + amountB, 2);
        vm.prank(approver);
        pool.approveNoteBatch(legitHash, amountA + amountB, 2);
        vm.prank(finance);
        pool.activateNoteBatch(commitments, employees, unlocks);
        vm.prank(employeeA);
        pool.claim(commitmentA, amountA, saltA, employeeA);
        require(token.balanceOf(employeeA) == amountA, "payroll unblocked");
    }

    /// R3-2: batch approved with count=2 but the list has 1 note, so
    /// activation reverts "count mismatch" forever and its obligations
    /// stayed locked. Now two people cancel the approved batch, the
    /// obligations are released, surplus is restored, and the batch can
    /// never be activated, claimed, or re-proposed.
    function testR3ApprovedUnactivatableBatchCancelledTwoPerson() public {
        _depositOnly();
        uint256 pooled = pool.poolBalance(); // 9,925
        bytes32[] memory commitments = new bytes32[](1);
        commitments[0] = commitmentA;
        address[] memory employees = new address[](1);
        employees[0] = employeeA;
        uint64[] memory unlocks = new uint64[](1);
        unlocks[0] = unlockOpen;
        bytes32 batchHash = pool.batchHashFor(commitments, employees, unlocks);
        // Approved total 3,000 with a wrong count of 2: unactivatable.
        vm.prank(finance);
        pool.proposeNoteBatch(batchHash, amountA, 2);
        vm.prank(approver);
        pool.approveNoteBatch(batchHash, amountA, 2);
        vm.prank(finance);
        vm.expectRevert();
        pool.activateNoteBatch(commitments, employees, unlocks);
        require(pool.totalObligations() == amountA, "obligations locked pre-fix");
        require(pool.surplus() == pooled - amountA, "surplus reduced");
        // Cancellation needs two different people naming the exact batch.
        vm.prank(stranger);
        vm.expectRevert();
        pool.proposeApprovedNoteBatchCancel(batchHash);
        vm.prank(finance);
        pool.proposeApprovedNoteBatchCancel(batchHash);
        vm.prank(finance);
        vm.expectRevert();
        pool.approveApprovedNoteBatchCancel(batchHash, amountA, 2);
        vm.prank(approver);
        vm.expectRevert();
        pool.approveApprovedNoteBatchCancel(batchHash, amountA + 1, 2);
        vm.prank(approver);
        pool.approveApprovedNoteBatchCancel(batchHash, amountA, 2);
        // Obligations released, surplus fully restored.
        require(pool.totalObligations() == 0, "obligations released");
        require(pool.surplus() == pooled, "surplus restored");
        // The cancelled batch can never be activated or claimed...
        vm.prank(finance);
        vm.expectRevert();
        pool.activateNoteBatch(commitments, employees, unlocks);
        vm.prank(employeeA);
        vm.expectRevert();
        pool.claim(commitmentA, amountA, saltA, employeeA);
        // ...nor re-proposed under the same hash.
        vm.prank(finance);
        vm.expectRevert();
        pool.proposeNoteBatch(batchHash, amountA, 2);
        // A fresh legit batch still runs and pays.
        (bytes32[] memory c2, address[] memory e2, uint64[] memory u2) = _batchArrays();
        bytes32 legitHash = pool.batchHashFor(c2, e2, u2);
        vm.prank(finance);
        pool.proposeNoteBatch(legitHash, amountA + amountB, 2);
        vm.prank(approver);
        pool.approveNoteBatch(legitHash, amountA + amountB, 2);
        vm.prank(finance);
        pool.activateNoteBatch(c2, e2, u2);
        vm.prank(employeeA);
        pool.claim(commitmentA, amountA, saltA, employeeA);
        require(token.balanceOf(employeeA) == amountA, "fresh batch pays");
    }

}

/// @dev Token that skims 10% on transferFrom (X05 fixture).
contract FeeToken {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(allowance[from][msg.sender] >= amount, "allowance");
        allowance[from][msg.sender] -= amount;
        require(balanceOf[from] >= amount, "balance");
        balanceOf[from] -= amount;
        balanceOf[to] += (amount * 90) / 100; // 10% skimmed
        return true;
    }
}
