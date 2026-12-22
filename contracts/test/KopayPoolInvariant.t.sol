// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.24;

import {KopayPool} from "../src/KopayPool.sol";
import {MockUSDT} from "../src/MockUSDT.sol";

interface VmInvariant {
    function prank(address sender) external;
    function warp(uint256 timestamp) external;
}

/// @notice Handler driving random-but-guarded action sequences against a
/// funded pool: direct transfers, extra note batches, claims, cancels,
/// surplus rescues and time warps. Guards keep every action valid so the
/// invariant run uses fail_on_revert = true.
contract KopayPoolHandler {
    VmInvariant constant vm =
        VmInvariant(address(uint160(uint256(keccak256("hevm cheat code")))));

    MockUSDT public token;
    KopayPool public pool;

    address public company = address(0xC001);
    address public finance = address(0xF001);
    address public approver = address(0xA001);
    address public feeRecipient = address(0xFE01);
    address public employeeA = address(0xE001);
    address public employeeB = address(0xE002);
    address public employeeC = address(0xE003);

    uint256 constant DEPOSIT = 10_000e6;
    uint256 amountA = 3_000e6;
    uint256 amountB = 2_400e6;
    bytes32 saltA = bytes32(uint256(0xA11CE));
    bytes32 saltB = bytes32(uint256(0xB0B));
    bytes32 commitmentA;
    bytes32 commitmentB;
    uint64 unlockB;

    bool claimedA;
    bool settledB;
    uint256 extraNonce;
    bytes32[] extraCommitments;
    uint256[] extraAmounts;
    bytes32[] extraSalts;
    bool[] extraClaimed;

    constructor() {
        vm.warp(1_800_000_000);
        token = new MockUSDT();
        pool = new KopayPool(address(token), company, finance, approver, feeRecipient, 20_000e6);
        token.mint(finance, 1_000_000e6);
        token.mint(address(this), 1_000_000e6);
        uint64 unlockA = uint64(block.timestamp);
        unlockB = uint64(block.timestamp + 30 days);
        commitmentA = pool.commitmentFor(employeeA, amountA, unlockA, saltA);
        commitmentB = pool.commitmentFor(employeeB, amountB, unlockB, saltB);

        vm.prank(finance);
        token.approve(address(pool), DEPOSIT);
        vm.prank(finance);
        pool.proposeDeposit(DEPOSIT);
        vm.prank(approver);
        pool.approveDeposit(DEPOSIT);

        bytes32[] memory commitments = new bytes32[](2);
        commitments[0] = commitmentA;
        commitments[1] = commitmentB;
        address[] memory employees = new address[](2);
        employees[0] = employeeA;
        employees[1] = employeeB;
        uint64[] memory unlocks = new uint64[](2);
        unlocks[0] = unlockA;
        unlocks[1] = unlockB;
        bytes32 batchHash = pool.batchHashFor(commitments, employees, unlocks);
        vm.prank(finance);
        pool.proposeNoteBatch(batchHash, amountA + amountB, 2);
        vm.prank(approver);
        pool.approveNoteBatch(batchHash, amountA + amountB, 2);
        vm.prank(finance);
        pool.activateNoteBatch(commitments, employees, unlocks);
    }

    function _bound(uint256 x, uint256 max) internal pure returns (uint256) {
        if (max == 0) return 0;
        return (x % max) + 1;
    }

    function directTransfer(uint256 amount) external {
        amount = _bound(amount, 5_000e6);
        token.transfer(address(pool), amount);
    }

    function claimA() external {
        if (claimedA) return;
        claimedA = true;
        vm.prank(employeeA);
        pool.claim(commitmentA, amountA, saltA, employeeA);
    }

    function settleB(bool cancel) external {
        if (settledB) return;
        if (cancel && block.timestamp < unlockB) {
            settledB = true;
            vm.prank(finance);
            pool.proposeCancel(commitmentB);
            vm.prank(approver);
            pool.approveCancel(commitmentB, amountB, saltB);
        } else if (block.timestamp >= unlockB) {
            settledB = true;
            vm.prank(employeeB);
            pool.claim(commitmentB, amountB, saltB, employeeB);
        }
    }

    function rescueSurplus(uint256 amount) external {
        uint256 surplus = pool.surplus();
        if (surplus == 0) return;
        amount = _bound(amount, surplus);
        vm.prank(finance);
        pool.proposeSurplusRescue(amount);
        vm.prank(approver);
        pool.approveSurplusRescue(amount);
    }

    function extraBatch(uint256 amount) external {
        uint256 surplus = pool.surplus();
        if (surplus == 0) return;
        amount = _bound(amount, surplus);
        extraNonce++;
        bytes32 salt = keccak256(abi.encode("extra", extraNonce));
        uint64 unlock = uint64(block.timestamp);
        bytes32 commitment = pool.commitmentFor(employeeC, amount, unlock, salt);
        bytes32[] memory commitments = new bytes32[](1);
        commitments[0] = commitment;
        address[] memory employees = new address[](1);
        employees[0] = employeeC;
        uint64[] memory unlocks = new uint64[](1);
        unlocks[0] = unlock;
        bytes32 batchHash = pool.batchHashFor(commitments, employees, unlocks);
        vm.prank(finance);
        pool.proposeNoteBatch(batchHash, amount, 1);
        vm.prank(approver);
        pool.approveNoteBatch(batchHash, amount, 1);
        vm.prank(finance);
        pool.activateNoteBatch(commitments, employees, unlocks);
        extraCommitments.push(commitment);
        extraAmounts.push(amount);
        extraSalts.push(salt);
        extraClaimed.push(false);
    }

    function claimExtra(uint256 index) external {
        if (extraCommitments.length == 0) return;
        index = index % extraCommitments.length;
        if (extraClaimed[index]) return;
        extraClaimed[index] = true;
        vm.prank(employeeC);
        pool.claim(extraCommitments[index], extraAmounts[index], extraSalts[index], employeeC);
    }

    function warpForward(uint256 secondsForward) external {
        vm.warp(block.timestamp + _bound(secondsForward, 40 days));
    }
}

/// @notice Invariant: outstanding obligations never exceed the pool token
/// balance, whatever sequence of transfers, batches, claims, cancels and
/// surplus rescues the fuzzer drives (sibro suggestion 2/8).
contract KopayPoolInvariantTest {
    KopayPoolHandler handler;
    KopayPool pool;

    function setUp() public {
        handler = new KopayPoolHandler();
        pool = handler.pool();
    }

    /// @dev Foundry invariant runner reads this (StdInvariant interface)
    /// to know which contract's functions to fuzz.
    function targetContracts() public view returns (address[] memory targets) {
        targets = new address[](1);
        targets[0] = address(handler);
    }

    function invariant_obligationsNeverExceedPoolBalance() public view {
        require(
            pool.totalObligations() <= pool.poolBalance(),
            "totalObligations exceeds pool balance"
        );
    }

    function invariant_surplusIsBalanceMinusObligations() public view {
        require(
            pool.surplus() == pool.poolBalance() - pool.totalObligations(),
            "surplus accounting broken"
        );
    }
}
