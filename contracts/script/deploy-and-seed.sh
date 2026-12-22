#!/usr/bin/env bash
# Deploy Kopay testnet pool + seed one open and one locked salary note.
# Usage: RPC_URL=<bsc testnet rpc> bash script/deploy-and-seed.sh
# Keys are read from contracts/.keys/*.key (mode 600, never printed).
set -euo pipefail
export PATH="$HOME/.foundry/bin:$PATH"
cd "$(dirname "$0")/.."
RPC_URL="${RPC_URL:-https://data-seed-prebsc-1-s1.binance.org:8545}"
# BSC testnet minimum gas price is 0.1 gwei; cast defaults below it.
GAS="--gas-price 100000000 --priority-gas-price 100000000"

addr() { cat ".keys/$1.address"; }
key() { cat ".keys/$1.key"; }

FINANCE=$(addr deployer)
APPROVER=$(addr approver)
EMPLOYEE_A=$(addr employee-a)
EMPLOYEE_B=$(addr employee-b)
COMPANY="$FINANCE"
FEE_RECIPIENT="$APPROVER"
CAP=20000000000        # 20,000 tUSDT (6 decimals)
DEPOSIT=10000000000    # 10,000 tUSDT
AMOUNT_A=3000000000    # 3,000 tUSDT, open note
AMOUNT_B=2400000000    # 2,400 tUSDT, locked note
# Salt wajib entropi tinggi (>=128-bit acak, tidak diturunkan dari data gaji).
# Salt seed testnet disimpan mode 600 di .keys/, tidak dicetak ke log.
SALT_A="0x$(openssl rand -hex 32)"
SALT_B="0x$(openssl rand -hex 32)"
umask 077
printf 'saltA=%s\nsaltB=%s\n' "$SALT_A" "$SALT_B" > .keys/seed-salts.txt
chmod 600 .keys/seed-salts.txt
NOW=$(date +%s)
UNLOCK_A=$NOW
UNLOCK_B=$((NOW + 2592000)) # +30 days

echo "deployer/finance: $FINANCE"
echo "chain-id: $(cast chain-id --rpc-url "$RPC_URL")"
echo "balance wei: $(cast balance "$FINANCE" --rpc-url "$RPC_URL")"

forge build --silent

# BSC testnet public RPC nodes lag on nonce propagation; retry sends.
send_tx() {
  local i
  for i in 1 2 3 4 5 6; do
    if cast send "$@"; then return 0; fi
    sleep 3
  done
  return 1
}

deploy() { # contract_path constructor_args...
  local path="$1"; shift
  local i out
  for i in 1 2 3 4 5 6; do
    if out=$(forge create "$path" --rpc-url "$RPC_URL" --private-key "$(key deployer)" --broadcast $GAS "$@" 2>/dev/null); then
      echo "$out" | grep -i "Deployed to:" | awk '{print $3}'
      sleep 3
      return 0
    fi
    sleep 3
  done
  return 1
}

TOKEN=$(deploy src/MockUSDT.sol:MockUSDT)
echo "MockUSDT: $TOKEN"
FACTORY=$(deploy src/KopayPool.sol:KopayPoolFactory)
echo "KopayPoolFactory: $FACTORY"

send_tx "$FACTORY" "createPool(address,address,address,address,address,uint256)" \
  "$TOKEN" "$COMPANY" "$FINANCE" "$APPROVER" "$FEE_RECIPIENT" "$CAP" \
  --rpc-url "$RPC_URL" --private-key "$(key deployer)" $GAS >/dev/null
POOL=$(cast call "$FACTORY" "pools(uint256)(address)" 0 --rpc-url "$RPC_URL")
echo "KopayPool (this deposit): $POOL"

send_tx "$TOKEN" "mint(address,uint256)" "$FINANCE" 100000000000 \
  --rpc-url "$RPC_URL" --private-key "$(key deployer)" $GAS >/dev/null
send_tx "$TOKEN" "approve(address,uint256)" "$POOL" "$DEPOSIT" \
  --rpc-url "$RPC_URL" --private-key "$(key deployer)" $GAS >/dev/null
send_tx "$POOL" "proposeDeposit(uint256)" "$DEPOSIT" \
  --rpc-url "$RPC_URL" --private-key "$(key deployer)" $GAS >/dev/null
send_tx "$POOL" "approveDeposit(uint256)" "$DEPOSIT" \
  --rpc-url "$RPC_URL" --private-key "$(key approver)" $GAS >/dev/null
echo "deposited: $DEPOSIT, pool balance: $(cast call "$POOL" 'poolBalance()(uint256)' --rpc-url "$RPC_URL")"

COMMIT_A=$(cast call "$POOL" "commitmentFor(address,uint256,uint64,bytes32)(bytes32)" "$EMPLOYEE_A" "$AMOUNT_A" "$UNLOCK_A" "$SALT_A" --rpc-url "$RPC_URL")
COMMIT_B=$(cast call "$POOL" "commitmentFor(address,uint256,uint64,bytes32)(bytes32)" "$EMPLOYEE_B" "$AMOUNT_B" "$UNLOCK_B" "$SALT_B" --rpc-url "$RPC_URL")
# Catatan gaji hanya lahir dari batch dua orang: finance mengajukan hash
# daftar + total agregat, approver menyetujui batch persis itu, finance
# mengaktifkan daftar persis itu. Tidak ada addNote sendirian.
BATCH_TOTAL=$((AMOUNT_A + AMOUNT_B))
BATCH_HASH=$(cast call "$POOL" "batchHashFor(bytes32[],address[],uint64[])(bytes32)" \
  "[$COMMIT_A,$COMMIT_B]" "[$EMPLOYEE_A,$EMPLOYEE_B]" "[$UNLOCK_A,$UNLOCK_B]" --rpc-url "$RPC_URL")
send_tx "$POOL" "proposeNoteBatch(bytes32,uint256,uint256)" "$BATCH_HASH" "$BATCH_TOTAL" 2 \
  --rpc-url "$RPC_URL" --private-key "$(key deployer)" $GAS >/dev/null
send_tx "$POOL" "approveNoteBatch(bytes32,uint256,uint256)" "$BATCH_HASH" "$BATCH_TOTAL" 2 \
  --rpc-url "$RPC_URL" --private-key "$(key approver)" $GAS >/dev/null
send_tx "$POOL" "activateNoteBatch(bytes32[],address[],uint64[])" \
  "[$COMMIT_A,$COMMIT_B]" "[$EMPLOYEE_A,$EMPLOYEE_B]" "[$UNLOCK_A,$UNLOCK_B]" \
  --rpc-url "$RPC_URL" --private-key "$(key deployer)" $GAS >/dev/null
echo "batch approved+activated: $BATCH_HASH total=$BATCH_TOTAL totalObligations=$(cast call "$POOL" 'totalObligations()(uint256)' --rpc-url "$RPC_URL")"
echo "pool balance after seed: $(cast call "$POOL" 'poolBalance()(uint256)' --rpc-url "$RPC_URL")"
# Simulasi klaim catatan terkunci B harus revert "note locked".
if cast call "$POOL" "claim(bytes32,uint256,bytes32,address)" "$COMMIT_B" "$AMOUNT_B" "$SALT_B" "$EMPLOYEE_B" \
    --from "$EMPLOYEE_B" --rpc-url "$RPC_URL" >/dev/null 2>&1; then
  echo "ERROR: locked claim simulation unexpectedly succeeded"; exit 1
else
  echo "locked claim simulation: revert as expected"
fi

cat <<EOF
SEEDED
token=$TOKEN
factory=$FACTORY
pool=$POOL
finance=$FINANCE
approver=$APPROVER
employeeA=$EMPLOYEE_A amountA=$AMOUNT_A unlockA=$UNLOCK_A commitmentA=$COMMIT_A
employeeB=$EMPLOYEE_B amountB=$AMOUNT_B unlockB=$UNLOCK_B commitmentB=$COMMIT_B
batchHash=$BATCH_HASH batchTotal=$BATCH_TOTAL
salts: .keys/seed-salts.txt (mode 600, testnet only)
EOF
