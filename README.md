# Kopay — Privacy in public

**Kopay — Privacy in public.** Confidential employee payroll on BNB Chain.
Official tagline set by the founder on 19 December 2026: the transaction
and its rules are public on the smart chain for anyone to verify, while
who earns what stays private.

Built for the **BNB Chain Privacy Hackathon**, **AnomaPay** track
("Onchain Privacy Made Easy", $10,000 pool). HackQuest draft project:
https://www.hackquest.io/projects/Kopay

Kopay lets a company deposit monthly salaries on BSC. **Every deposit
creates a separate shielded pool contract owned by that company itself**
for that deposit's payroll form/cycle (founder decision: "setiap setoran
pool berbeda kontrak") — there is no single shared mega-contract. Kopay is
software only, never the custodian, holds no admin key, and cannot
withdraw pool funds. Each employee claims only with their own
signature, to any address they choose. Amounts and recipients stay hidden
from the public, while the company keeps its own payroll reporting. If an
employee loses their phone, remote 2-of-3 guardian recovery (the company
verifies identity inside its own HR system, e.g. by video call, but can
never grant access alone; no identity data goes to Kopay) restores
access after a security waiting period.

**Kopay holds no company data and no employee data. Kopay only runs
confidential employee payroll.**

## Pool security design

- **One pool contract per deposit (isolation by design).** Every deposit
  creates a new, separate pool contract owned by that company for that
  deposit's payroll cycle, with a hard cap set by its Finance team;
  deposits above the cap are rejected. There is no single shared
  mega-contract. A bug or attack on one pool can only threaten that
  deposit's funds — not other deposits, not other companies, and not the
  next cycle. The next deposit uses a fresh contract that can carry the
  latest template fixes.
- **One audited template, stamped per deposit.** Every pool is an
  identical copy of a single pool template audited once; anyone can verify
  a pool matches the audited template fingerprint. Re-audit is needed only
  when the template itself changes, not for every pool, company, or deposit.
- **Old pools stay claimable, no expiry.** Opened salary notes in an older
  pool remain valid until the employee claims them. An employee who saves
  several months holds notes across several pools; the app shows their
  total claimable balance.
- **Bug response.** If a bug is found in a pool, new deposits into that
  pool stop and the company uses a new pool for the next deposit.
- **No admin key, no upgrades.** Nobody — not Kopay, not HR, not Finance —
  can drain a pool or change its rules after funding, including the agreed
  service fee (0.75% of deposits).
- **Signature-bound exits, anti-replay.** Every exit is bound to a signature
  covering company, pool, salary month, amount, destination address, and a
  single-use nonce. A claim signature cannot be replayed for another month,
  pool, or recipient.
- **Only two exits.** The employee claims vested months with their own
  signature; funds return to the company only when Finance signs
  cancellation of unvested months on resignation, or through the verified
  death process below. Even the company that owns the pool cannot take
  back vested salary outside that process.
- **If an employee dies.** Kopay has no beneficiary designation and does
  not handle inheritance (founder decision). HR or Finance verifies an
  official death certificate inside the company's own HR records; Kopay
  receives only the approval result, never the certificate or employee
  data. After guardian approval and a waiting period with
  notification (as in lost-phone recovery), rights over the employee's
  salary notes pass to the company, which can then withdraw the funds.
  Settling matters with the employee's family is the company's
  responsibility outside Kopay.
- **Claim-fee policy, chosen by the company.** At pool setup the company
  picks who bears the relayer/gas cost of employee claims (founder
  decision, because some companies will not absorb it): **company pays** —
  employees receive salary in full (the default) — or **employee pays** —
  the fee is deducted from the claim in the same stablecoin and shown
  transparently in the claim preview before signing. Either way employees
  never need BNB: AnomaPay gas abstraction means they only sign the claim
  intent and the relayer fee is paid in the salary asset itself. The policy
  is part of the pool rules agreed at deposit time; it cannot be changed
  unilaterally for salary already deposited, only for the next deposit
  cycle. The fee figure in this build (0.35 USDT) is a mock estimate until
  the real Heliax relayer is connected.
- **Two-step key rotation.** Recovery commits with 2-of-3 guardian approval
  (HR, Finance, employee; optional Kopay / trusted person), then confirms
  only after a waiting period with cancellation notification; the old
  wallet is revoked. Recovery is a core feature from day one.
- **If the company wallet is hacked** (founder decision). Deposits and
  cancellation of unopened months require approval from two different
  people at the company (for example Finance proposes, a second officer
  approves), so one leaked Finance key cannot cancel salary or drain the
  pool on its own. The company holds no admin key over vested salary —
  the pool has no admin key and no upgrades, and Kopay is not the
  custodian. The Finance-set pool cap bounds the maximum exposure from an
  unauthorized deposit, and deposits above the cap are rejected.
  Cancellations and rule changes are written to the encrypted audit
  record and trigger notifications; rules cannot be changed unilaterally
  for salary already deposited, only for the next deposit cycle. If a
  company key is suspected leaked, the company freezes new proposals and
  rotates its signers through the guardian process with a waiting period,
  while salary notes already locked in the pool stay the employees'.
- Honest limits: per-deposit isolation limits how much one bug can
  threaten; it is prevention, not a promise that funds can never be lost.
  Kopay does not offer insured funds or an unhackable system; audits come
  before large real deposits.

## Privacy with compliance

**Privacy for employees, transparency for compliance.** Kopay is payroll
infrastructure for verified companies — not a mixer, and not a way to hide
the origin of funds. An individual who wants to launder money has no door
into Kopay: they would have to run a real company, register real
employees, and deposit real salaries, which makes the funds more
traceable, not less.

- **No KYC or company data is spread to Kopay** (founder decision,
  18 Dec 2026). Kopay does not receive or store company KYC, company
  profiles, or HR/Finance personal data; the company keeps its own data.
  Kopay only receives the company wallet address, signer roles, and the
  payroll form: employee Pay Addresses with amount, month, and opening
  date. Employee names and emails are not required in Kopay; they stay
  in the company's own HR system.
- **Verification without handing over documents.** A trusted verifier
  checks the company; Kopay only receives the pass result, and the
  documents never pass through or get stored by Kopay. Honest limit:
  compliance then rests on that verifier and the company, so the
  verification result itself must be auditable.
- **The depositor address is confirmed clean before any transaction.**
  The company first submits its depositor wallet address; it is screened
  for sanctions exposure, mixer links, address age and activity, source
  of funds, and transaction patterns. Only after it passes may the
  company transact, and the pool contract accepts deposits only from that
  approved depositor address. Screening repeats periodically and before
  large deposits.
- **Recovery is the one human-approval exception.** Lost-access
  recovery requires key 1 and key 2 — two guardian approvals from the
  2-of-3 set (HR, Finance, employee) — plus a waiting period with
  cancellation notification.
- **No individual pools, no free-form deposits.** Individuals cannot open
  a pool or deposit arbitrary funds. Every deposit must match a payroll
  form: the employee roster, the salary amount per month, and the date
  each month opens.
- **The source of funds stays visible.** The company's total deposit is
  public on-chain, so where the money came from is traceable. Only the
  split into individual salaries stays private.
- **Only two exits for funds.** An entitled employee claims an opened
  month with their own signature, or funds return to the same company —
  Finance cancelling an unopened month, or the verified death process
  (official death certificate verified by HR or Finance inside the
  company's own records, guardian approval, waiting period). There is no third exit for an outsider to
  withdraw to an arbitrary address.
- **Caps, audit trail, selective proof.** Each pool has a hard cap set by
  Finance; every deposit, claim, and cancellation is kept in an encrypted
  audit record; and an entitled auditor or regulator can be shown one
  payroll cycle without exposing every employee's salary.
- **Internal company matters stay with the company.** Salary levels, who
  is on the roster, ghost-employee fraud, internal disputes, and family
  matters are the company's responsibility. Kopay only guards salary
  privacy and the pool rules written in the payroll form.
- **Salary stays in crypto.** Kopay never converts salary to rupiah or
  any fiat currency; pay stays in the salary stablecoin from deposit to
  claim.
- **Two account types.** A company account with Finance and HR signer
  roles, and an employee account holding the employee's own keyring.
  Employees are known to their employer inside the employer's own HR
  system; Kopay only sees Pay Addresses on the payroll form. They are
  private from the public and from each other.

**Laundering money through Kopay is deliberately hard** (founder
decision, 19 Dec 2026). The depositor address must be confirmed clean
first — sanctions, mixer links, source of funds, and transaction
patterns — and the pool accepts deposits only from that approved
address. Every deposit must match a payroll form and stay under the cap
of its own isolated per-deposit pool. Funds have only two exits: an
entitled employee's claim, or back to the same company. Each deposit
creates a new recorded pool that can be audited, and there is no
free-form in-and-out like a mixer.

Compliance rests on the address screening, the verifier and the
company, and on audit. Compliance here is a design commitment, not a
legal guarantee. Company verification, screening, and reporting
obligations are implemented with the operating company before real
payroll runs on Kopay.

## Run it

Requirements: Node.js 22+.

```bash
npm install
npm run dev        # local development
npm run build      # typecheck + production build
npm run preview    # preview the production build
```

Optional configuration: copy `.env.example` to `.env.local`. The public
Anoma endpoints from the official docs are the defaults; no credential
values are committed to this repo. Heliax credentials, once issued, are
**server-side only**: never put a secret in a `VITE_` variable, because
Vite bundles those values into the public client JavaScript. The public
repo shows the app and security design; the transaction engine, relayer,
and credentials stay in Kopay's private repo; company and employee
identity data is never sent to Kopay at all.

## What works today

- **Overview** — privacy model (what stays private, who sees what, which
  rules are enforced), pool security design (one pool contract per
  deposit, isolation, no-expiry old pools), "If the company wallet is
  hacked" (two-person approval, no admin key over vested salary, cap,
  audit + notifications, signer rotation), "Privacy with compliance"
  (verified companies only, no individual pools, visible source of funds,
  two exits, encrypted audit trail), pool stats, activity log, and
  AnomaPay integration status with read-only endpoint probes.
- **Company dashboard** — add payroll-form rows (demo labels simulate
  the company's own HR view; Kopay receives only Pay Addresses, amount,
  month, and opening date), deposit into a new
  company-owned shielded pool for that deposit/cycle with a Finance-set cap (over-cap deposits are rejected), adjust the
  cap, choose the claim-fee policy (company pays, default, or employee
  pays), and cancel unvested months on resignation (funds return to the
  company; vested months stay the employee's).
- **Employee view** — create a real Anoma SDK keyring locally, share the
  Pay Address, preview each claim (salary, estimated claim fee, amount
  received under the company's fee policy), and claim open months to any
  self-chosen address. Claiming a locked month is rejected even with a
  valid signature.
- **Recovery** — report a lost phone, HR verification, 2-of-3 guardian
  approvals (HR, Finance, employee; optional Kopay / trusted person),
  waiting period with cancellation notification, then key rotation and
  old-wallet revocation. The same screen states the death process: no
  beneficiary designation; HR or Finance verifies an official death
  certificate inside the company's own records, and after guardian
  approval and a waiting
  period, rights over the salary notes pass to the company.
- **Public Eye toggle** — switch between what the public sees (amounts and
  identities masked) and the owner view, across all screens.
- **Wallet connect** — wagmi injected connector for BSC / BSC testnet,
  read-only. No transaction is sent from this build.
- Service fee: 0.75% of company deposits.
  Claim relayer fees are separate and follow the company's claim-fee policy
  above (mock estimate 0.35 USDT per claim in the demo state).

## Architecture: mock vs Anoma adapter

All screens share one state store (`src/lib/store.tsx`) so company,
employee, and recovery flows stay consistent. The adapter boundary is
`src/lib/anoma.ts`:

- **Mock adapter (default)** — local state machine implementing the exact
  Kopay rules: pool cap, month vesting, single-use salary notes,
  resignation cancellation, guardian recovery. Keyrings and Pay Addresses
  are real (SDK, see below); pool state and claims are simulated. A
  `kopay_mock_` placeholder is only a labelled fallback if SDK key
  generation ever fails in the browser.
- **Live endpoints (read-only)** — configured with the public endpoints
  from the official Anoma docs
  (docs.anoma.net/build-simple-app):
  - backend `https://backend.anoma.money`
  - indexer `https://indexer.anoma.money`
  - envio `https://envio.anoma.money/v1/graphql`

  Live mode only runs read-only reachability probes. Value-moving calls
  (mint / transfer / burn) stay disabled until Heliax confirms hackathon
  credentials and an explicit go-ahead exists. No mainnet transaction and
  no real funds are used anywhere in this build.

SDK: `@anomaorg/anoma-app-sdk@2.0.1`, executed read-only on 18 Dec 2026
after explicit confirmation. Runtime findings (the docs describe an older
API surface):

- `initSdk()` exists (docs: `initWasm`); in Node it fails with
  `fetch failed` loading its WASM binary, which the browser build resolves
  as an asset.
- `createUserKeyring()` + `getPayAddressFromKeyring()` work offline:
  a real 184-character Pay Address was generated, `isValidPayAddress`
  returned `true`, and `decodePayAddress` round-tripped the four public
  keys. The Employee and Recovery flows now use this for real.
- `allSupportedChains`, `IndexerClient`, `EnvioClient`, and
  `TransferBackendClient` do **not** exist in v2.0.1 exports. Chain config
  (including BSC and its `forwarderAddress`) is a `SupportedChainConfig`
  supplied by the backend network-configuration response — so proving BSC
  from runtime, and any deposit/claim/withdraw, needs backend access.

## Honest status (19 Dec 2026)

- This is a **working app skeleton with mock pool state and real SDK
  keyrings**, not yet real private transfers. Salary notes and claims are
  simulated locally in the app; keyring/Pay Address generation is the
  real SDK.
- **Pool contract written, attacked, fixed and locally proven
  (19 Dec 2026):** `contracts/src/KopayPool.sol` implements one pool per
  deposit owned by the company, screened-depositor-only funding, pool cap,
  salary-note commitments (amount not stored in the clear), claim-once by
  the note owner after unlock to any address, finance cancellation of
  unopened notes only, 0.75% service fee, no admin key, no upgrade.
  Sibro's attack review proved the first version's single-person
  `addNote` let finance alone drain the pool (9,925 -> 0 tUSDT, High).
  Fixed: `addNote` is gone — notes exist only inside a batch finance
  proposes (hash of the note list + aggregate total) and the approver
  approves exactly, after the deposit has landed; total obligations can
  never exceed the pooled balance after the fee and a batch can never
  settle more than its approved total; deposit approval names the exact
  amount and a pending proposal cannot be overwritten; only the company
  itself can register a pool in its name in the factory
  (`msg.sender == company` — sibro proved the earlier company-or-finance
  guard was bypassable because finance is a free parameter a stranger
  could name itself; `verifyPool` binds registry to immutable rules); deposit accounting measures the
  net received amount and rejects fee-on-transfer tokens. Note salts
  MUST be high-entropy random (>=128 bits, never derived from payroll
  data) or amounts can be brute-forced from the public commitment.
  No batch can brick the pool (sibro round 3, Medium availability): a
  pending batch proposal can be cancelled by finance or the approver
  (`cancelNoteBatchProposal`), so a garbage proposal cannot block payroll
  forever, and an approved-but-unactivated batch can be cancelled by two
  people, releasing its obligations back to surplus; its notes can never
  be activated or claimed afterwards.
  `forge test`: **27 passed, 0 failed** (13 original + 8 attack
  regressions X01/X02/X12/X03/X04, batch-total cap, fee-on-transfer,
  3 surplus-rescue tests, 2 round-3 batch-cancel regressions, and a
  Foundry invariant suite: 64 runs /
  2,048 handler calls proving totalObligations <= pool balance and
  surplus == balance - totalObligations under random transfers, batches,
  claims, cancels, rescues and warps). Surplus above outstanding
  obligations (e.g. a direct transfer into the pool) can be rescued back
  to the company only, capped at balance - totalObligations, with two
  people approving an exact amount; employee note funds are untouchable.
- **Redeployed and seeded on BSC testnet (chain 97, 19 Dec 2026):**
  MockUSDT `0x8059F6F0256C01F7E52aF6Bd6F62F13107Bf4B05`, KopayPoolFactory
  `0xB52dB3346fEa18450c809feF385498E7fb86249F`, KopayPool (this deposit)
  `0x8cE5E4Ca72188C83c296bAB66609a66352E72C8F`. Seeded with a 10,000 tUSDT deposit;
  on-chain pool balance verified at 9,925 tUSDT after the 75 tUSDT
  (0.75%) service fee, total obligations 5,400 tUSDT, one open salary
  note (3,000 tUSDT) and one locked note (2,400 tUSDT, +30 days) inside
  the two-person approved batch; a locked-note claim simulation
  reverted with `note locked`; a stranger naming itself finance and a
  finance that is not the company both revert with `only company` on
  `createPool`, verified on-chain; batch-cancel guards also verified
  on-chain by simulation (stranger cancel reverts
  `only finance or approver`, cancelling the activated batch reverts
  `batch already activated`). The previous pool
  `0x555536ecF9d7ff2fde0A4F5Ec45C56b6391Ee8BA` (and earlier pools
  `0xea71777A9c611a392F40221747ad29FA464e1c0D`,
  `0xdE67233bD254199fac2B3d458127d8763677d92e` and the first pool
  `0x10485e20Af7449Ed475Df96a9Ca4D392B4282eF0`) is superseded — do not use
  it. Test tokens have no value; no real funds were used. Challenge
  package for the team testers: `contracts/PAKET-UJI-TESTNET.md`.
- The pool contract is a transparent testnet proof of the payroll rules;
  real shielded salary transfers still need AnomaPay/Heliax access below.
- Heliax credentials (backend / indexer / Envio) are **not yet issued**;
  a routing request was posted in the official BNB Hack Telegram group and
  is awaiting reply. The docs prerequisite says "contact Heliax for
  credentials", so the public endpoints may be allowlisted or
  rate-limited.
- Endpoint probes from the build VM on 18 Dec 2026: all three public
  endpoints returned `curl: (52) Empty reply from server` (HTTP 000),
  while docs.anoma.net, anoma.net, anomapay.app, and npm all returned
  HTTP 200 from the same network. So general egress works; whether
  anoma.money rejects this network or requires allowlisting is unproven.
  The in-app probe button re-checks from the visitor's browser.
- What genuinely needs Heliax: backend network configuration (BSC chain
  config + forwarder), indexer resource fetching, and any value-moving
  mint/transfer/burn. Local keyring + Pay Address needs no credentials.
- Safety note: AnomaPay paused deposits on 16 Dec 2026 over a RISC Zero
  issue and reported recovery the same day — another reason this build is
  read-only until access is confirmed. Kopay does not promise insured
  funds or an unhackable system; protection is prevention (per-deposit
  pool isolation, pool caps, audits, no admin key).

## Ownership and license

Kopay is owned by **Ahmad Hosen** (© 2026, all rights reserved — see
[LICENSE](LICENSE)). Submitting Kopay to the BNB Chain Privacy Hackathon
does not transfer ownership or any intellectual property rights; any
license to the organizers/sponsors is limited to reviewing, testing,
judging, and showcasing the submission, per the HackQuest Terms of
Service. No use, copying, modification, or redistribution is permitted
without Ahmad Hosen's prior written permission. Third-party components
remain under their own licenses.

## Submission checklist (deadline 15 Jan 2027, 23:59 UTC)

- [x] HackQuest registration + draft project
- [x] App skeleton with full product flows (this repo)
- [x] Real SDK keyring + Pay Address (offline, read-only verified)
- [ ] Heliax credentials → backend chain config, deposit, claim, withdraw
- [ ] Public app website
- [ ] X post introducing Kopay
- [ ] Pitch video
- [ ] Re-tick AnomaPay track at final submission and verify it persists
