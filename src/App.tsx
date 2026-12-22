import { useState } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { useKopay, type ActionResult } from "./lib/store";
import { claimPreview, fmt, mask, type ClaimFeePayer } from "./lib/model";
import { anomaConfig, probePublicEndpoints, type ProbeResult } from "./lib/anoma";

type View = "overview" | "company" | "employee" | "recovery";

function Notice({ result }: { result: ActionResult | null }) {
  if (!result) return null;
  return <div className={`notice ${result.ok ? "ok" : "err"}`}>{result.message}</div>;
}

function WalletButton() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  if (isConnected && address)
    return (
      <button className="btn ghost" onClick={() => disconnect()}>
        {address.slice(0, 6)}…{address.slice(-4)} · Disconnect
      </button>
    );
  return (
    <button
      className="btn ghost"
      disabled={isPending || connectors.length === 0}
      onClick={() => connect({ connector: connectors[0] })}
    >
      {isPending ? "Connecting…" : "Connect wallet"}
    </button>
  );
}

function Overview() {
  const { state } = useKopay();
  const [probes, setProbes] = useState<ProbeResult[] | null>(null);
  const [probing, setProbing] = useState(false);
  const eye = state.publicEye;

  return (
    <section>
      <div className="hero">
        <p className="eyebrow">BNB Chain Privacy Hackathon · AnomaPay track</p>
        <p className="tagline">Kopay — Privacy in public.</p>
        <h1>Payroll nobody can peek at.</h1>
        <p className="lede">
          Kopay lets a company deposit monthly salaries on BSC. Every deposit creates a separate shielded pool contract owned by that company for that deposit's payroll cycle — there is no single shared mega-contract. Kopay is software, never the custodian. Each
          employee claims only with their own signature, to any address they choose. Amounts
          and recipients stay hidden from the public — and a lost phone does not mean lost pay.
          Kopay holds no company data and no employee data; Kopay only runs confidential
          employee payroll.
        </p>
        <div className="heroStats">
          <div className="stat">
            <span>Current deposit pool</span>
            <strong>{eye ? "••••••" : `${fmt(state.pool.deposited)} USDT`}</strong>
          </div>
          <div className="stat">
            <span>Pool cap (Finance)</span>
            <strong>{fmt(state.pool.cap)} USDT</strong>
          </div>
          <div className="stat">
            <span>Employees</span>
            <strong>{state.employees.length}</strong>
          </div>
          <div className="stat">
            <span>Service fee</span>
            <strong>{state.pool.feePercent}% of deposits</strong>
          </div>
        </div>
      </div>

      <div className="grid2">
        <article className="card">
          <h2>What stays private</h2>
          <ul className="ticks">
            <li>Salary amounts and claim recipients are hidden from the public.</li>
            <li>Each employee sees only their own salary; the company sees its own payroll reporting.</li>
            <li>Salary notes are encrypted to the employee's key and single-use.</li>
            <li>No admin, HR, or guardian can move an employee's salary alone.</li>
            <li>Kopay receives no KYC, company profile, HR/Finance data, or employee names/emails — that data stays with the company.</li>
          </ul>
        </article>
        <article className="card">
          <h2>Rules the contract enforces</h2>
          <ul className="ticks">
            <li>Every deposit gets its own separate pool contract for that payroll cycle, stamped from one audited template; deposits above the Finance-set cap are rejected.</li>
            <li>The depositor address must be submitted and confirmed clean first; the pool accepts deposits only from that approved depositor address.</li>
            <li>Opened salary notes never expire: an employee may leave pay in an older pool and claim it whenever they choose.</li>
            <li>Locked months cannot be claimed early, even with a valid signature.</li>
            <li>On resignation, Finance can cancel only unvested months; vested pay stays the employee's.</li>
            <li>Recovery needs 2-of-3 guardians (HR, Finance, employee) plus a waiting period.</li>
            <li>If an employee dies, HR or Finance verifies an official death certificate inside the company's own records; after guardian approval and a waiting period, rights over the salary notes pass to the company. Kopay receives only the approval result, not the certificate or employee data.</li>
          </ul>
          <p className="fine">
            Honest limits: Kopay reduces exposure with per-deposit pool isolation, pool caps, audits, and no admin key. It
            does not promise insured funds or an unhackable system.
          </p>
        </article>
      </div>

      <article className="card">
        <h2>How the pool protects funds</h2>
        <ul className="ticks">
          <li><strong>One pool contract per deposit.</strong> Every company deposit creates a new, separate pool contract owned by that company for that deposit's payroll form/cycle. There is no single shared mega-contract holding everyone's payroll. Kopay provides software only, holds no admin key, and cannot withdraw pool funds.</li>
          <li><strong>No admin key, no upgrades.</strong> Nobody — not Kopay, not HR, not Finance — can drain the pool or change its rules after funding, including the agreed service fee.</li>
          <li><strong>Every exit is signature-bound.</strong> A claim signature binds company, pool, salary month, amount, destination address, and a single-use nonce, so it cannot be replayed for another month, pool, or recipient.</li>
          <li><strong>Only two exits exist.</strong> The employee claims vested months with their own signature; funds return to the company only when Finance cancels unvested months on resignation, or through the verified death process below. Even the company that owns the pool cannot take back vested salary outside that process.</li>
          <li><strong>If an employee dies.</strong> Kopay has no beneficiary designation. HR or Finance verifies an official death certificate inside the company's own records; after guardian approval and a waiting period with notification, rights over the employee's salary notes pass to the company, which can then withdraw the funds. Kopay receives only the approval result — never the certificate, KYC, or employee data. Settling matters with the employee's family is the company's responsibility outside Kopay.</li>
          <li><strong>One audited template, stamped per deposit.</strong> Every pool is an identical copy of a single pool template that is audited once; anyone can verify a pool matches the audited template fingerprint. Re-audit is needed only when the template itself changes, not for every pool.</li>
          <li><strong>Isolation bounds the blast radius.</strong> A bug or attack on one pool can only threaten that deposit's funds — not other deposits, not other companies, and not the next cycle. The next deposit uses a fresh contract that can carry the latest fixes and audit.</li>
          <li><strong>Old pools stay claimable.</strong> Opened salary notes in an older pool remain valid with no expiry until the employee claims them. An employee who saves several months holds notes across several pools; the app shows their total claimable balance.</li>
          <li><strong>Bug response.</strong> If a bug is found, new deposits into the affected pool stop and the company uses a new pool for the next deposit. Each pool also has a hard cap set by Finance.</li>
          <li><strong>Two-step key rotation.</strong> Recovery commits with 2-of-3 guardian approval, then confirms only after a waiting period with cancellation notification. Recovery is a core feature from day one, not an afterthought.</li>
        </ul>
        <p className="fine">
          Honest limits: per-deposit isolation limits how much one bug can threaten; it is not a promise that funds can never be
          lost. Kopay does not offer insured funds or an unhackable system; audits come before
          large real deposits.
        </p>
      </article>

      <article className="card">
        <h2>If the company wallet is hacked</h2>
        <ul className="ticks">
          <li><strong>Two different people approve.</strong> Deposits and cancellation of unopened months need approval from two different people at the company — for example Finance proposes, a second officer approves — so one leaked Finance key cannot cancel salary or drain the pool on its own.</li>
          <li><strong>No admin key over vested salary.</strong> The company has no admin key to withdraw an opened month that belongs to an employee. The pool has no admin key and no upgrades, and Kopay is not the custodian.</li>
          <li><strong>The pool cap bounds the damage.</strong> Deposits above the Finance-set cap are rejected, so the cap limits the maximum exposure from an unauthorized deposit.</li>
          <li><strong>Everything is recorded and announced.</strong> Cancellations and rule changes are written to the encrypted audit record and trigger notifications. Rules cannot be changed unilaterally for salary already deposited; changes apply only to the next deposit cycle.</li>
          <li><strong>Key-compromise response.</strong> If a company key is suspected leaked, the company freezes new proposals and rotates its signers through the guardian process with a waiting period. Salary notes already locked in the pool stay the employees' throughout.</li>
        </ul>
        <p className="fine">
          Honest limits: these measures shrink what one stolen key can do; they are not a
          promise that funds can never be lost.
        </p>
      </article>

      <article className="card">
        <h2>Privacy with compliance</h2>
        <p>
          <strong>Privacy for employees, transparency for compliance.</strong> Kopay is payroll
          infrastructure for verified companies — not a mixer, and not a way to hide the origin
          of funds.
        </p>
        <ul className="ticks">
          <li><strong>No KYC or company data is spread to Kopay.</strong> Kopay does not receive or store company KYC, company profiles, or HR/Finance personal data. The company keeps its own data. Kopay only receives the company wallet address, signer roles, and the payroll form: employee Pay Addresses with amount, month, and opening date. Employee names and emails are not required in Kopay; they stay in the company's own HR system.</li>
          <li><strong>Verification without handing over documents.</strong> A trusted verifier checks the company; Kopay only receives the pass result, and the documents never pass through or get stored by Kopay. Honest limit: compliance then rests on that verifier and the company, so the verification result itself must be auditable.</li>
          <li><strong>Recovery is the one human-approval exception.</strong> Lost-access recovery requires key 1 and key 2 — two guardian approvals from the 2-of-3 set (HR, Finance, employee) — plus a waiting period with cancellation notification.</li>
          <li><strong>The depositor address is confirmed clean before any transaction.</strong> The company first submits its depositor wallet address; it is screened for sanctions exposure, mixer links, address age and activity, source of funds, and transaction patterns. Only after it passes may the company transact, and the pool contract accepts deposits only from that approved depositor address. Screening repeats periodically and before large deposits, because a clean address today can receive tainted funds tomorrow.</li>
          <li><strong>Individuals cannot open a pool or deposit free-form funds.</strong> Every deposit must match a payroll form: the employee roster, the salary amount per month, and the date each month opens. There is no deposit without a payroll behind it.</li>
          <li><strong>The source of funds stays visible.</strong> The company's total deposit is public on-chain, so where the money came from is traceable. Only the split into individual salaries stays private.</li>
          <li><strong>Only two exits for funds.</strong> An entitled employee claims an opened month with their own signature, or funds return to the same company — Finance cancelling an unopened month, or the verified death process (official death certificate verified by HR or Finance inside the company's own records, guardian approval, waiting period). There is no third exit for an outsider to withdraw to an arbitrary address.</li>
          <li><strong>Caps, audit trail, selective proof.</strong> Each pool has a hard cap, every deposit, claim, and cancellation is kept in an encrypted audit record, and an entitled auditor or regulator can be shown one payroll cycle without exposing every employee's salary.</li>
          <li><strong>Internal company matters stay with the company.</strong> Salary levels, who is on the roster, ghost-employee fraud, internal disputes, and family matters are the company's responsibility. Kopay only guards salary privacy and the pool rules written in the payroll form.</li>
          <li><strong>Salary stays in crypto.</strong> Kopay never converts salary to rupiah or any fiat currency; pay stays in the salary stablecoin from deposit to claim.</li>
          <li><strong>Two account types.</strong> A company account with Finance and HR roles, and an employee account holding the employee's own keyring. Employees are known to their employer; they are private from the public and from each other.</li>
        </ul>
        <p>
          <strong>Laundering money through Kopay is deliberately hard.</strong> The depositor
          address must be confirmed clean first — sanctions, mixer links, source of funds, and
          transaction patterns — and the pool accepts deposits only from that approved address.
          Every deposit must match a payroll form and stay under the cap of its own isolated
          per-deposit pool. Funds have only two exits: an entitled employee's claim, or back to
          the same company. Each deposit creates a new recorded pool that can be audited, and
          there is no free-form in-and-out like a mixer.
        </p>
        <p className="fine">
          Compliance rests on the address screening, the verifier and the company, and on audit.
          Compliance here is a design commitment, not a legal guarantee. Company
          verification, screening, and reporting obligations are implemented with the operating
          company before real payroll runs on Kopay.
        </p>
      </article>

      <article className="card">
        <div className="rowBetween">
          <h2>AnomaPay integration status</h2>
          <span className={`pill ${state.adapterMode === "live" ? "live" : ""}`}>
            Adapter: {state.adapterMode}
          </span>
        </div>
        <p>
          SDK <code>@anomaorg/anoma-app-sdk@2.0.1</code> is installed and executed read-only:
          real local keyrings and Pay Addresses already work offline (Employee view). Public
          endpoints from the official docs are configured; value-moving calls stay disabled
          until Heliax confirms hackathon credentials. Live mode below only runs read-only probes.
        </p>
        <dl className="kv">
          <dt>Backend</dt>
          <dd>{anomaConfig.backendUrl}</dd>
          <dt>Indexer</dt>
          <dd>{anomaConfig.indexerUrl}</dd>
          <dt>Envio</dt>
          <dd>{anomaConfig.envioUrl}</dd>
          <dt>API key</dt>
          <dd>server-side only, never in this app (awaiting Heliax)</dd>
        </dl>
        <button
          className="btn"
          disabled={probing}
          onClick={async () => {
            setProbing(true);
            setProbes(await probePublicEndpoints());
            setProbing(false);
          }}
        >
          {probing ? "Probing…" : "Probe public endpoints (read-only)"}
        </button>
        {probes && (
          <ul className="probeList">
            {probes.map((p) => (
              <li key={p.name}>
                <strong>{p.name}</strong> — {p.ok ? "reachable" : "not reachable"}: {p.detail}
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="card">
        <h2>Activity</h2>
        <ul className="log">
          {state.log.map((entry, i) => (
            <li key={i}>{entry}</li>
          ))}
        </ul>
      </article>
    </section>
  );
}

function Company() {
  const { state, addEmployee, deposit, setCap, setClaimFeePayer, cancelUnvested } = useKopay();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [monthly, setMonthly] = useState("1500");
  const [depositAmount, setDepositAmount] = useState("3000");
  const [cap, setCapInput] = useState(String(state.pool.cap));
  const eye = state.publicEye;

  return (
    <section>
      <h1 className="pageTitle">Company dashboard</h1>
      <p className="lede">
        Company signer view (mock): Kopay sees only the depositor wallet address, signer roles, and the payroll form — no KYC, company profile, or HR/Finance data. Add payroll-form rows, fund your company-owned
        shielded pool — every deposit creates its own separate pool contract for that payroll cycle — and cancel only unvested months when someone resigns. Kopay never holds any pool.
      </p>
      <Notice result={result} />
      <div className="grid2">
        <article className="card">
          <h2>Company-owned pool (this deposit)</h2>
          <p className="fine">Deposits are accepted only from the company's depositor address after it has been submitted and confirmed clean (sanctions, mixer links, address age/activity, source of funds, patterns), re-screened periodically and before large deposits.</p>
          <dl className="kv">
            <dt>Company (demo label)</dt>
            <dd>{state.pool.companyName}</dd>
            <dt>Deposited</dt>
            <dd>{eye ? "••••••" : `${fmt(state.pool.deposited)} USDT`}</dd>
            <dt>Cap</dt>
            <dd>{fmt(state.pool.cap)} USDT</dd>
            <dt>Headroom</dt>
            <dd>{eye ? "••••••" : `${fmt(state.pool.cap - state.pool.deposited)} USDT`}</dd>
          </dl>
          <label>
            Deposit amount (USDT)
            <input value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} inputMode="decimal" />
          </label>
          <button className="btn" onClick={() => setResult(deposit(Number(depositAmount)))}>
            Deposit to pool
          </button>
          <label>
            Pool cap (USDT)
            <input value={cap} onChange={(e) => setCapInput(e.target.value)} inputMode="decimal" />
          </label>
          <button className="btn ghost" onClick={() => setResult(setCap(Number(cap)))}>
            Update cap
          </button>
        </article>

        <article className="card">
          <h2>Add payroll-form row</h2>
          <label>
            Company-side label (demo only — never sent to Kopay)
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sari Dewi" />
          </label>
          <label>
            Company-side role label (demo only)
            <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Designer" />
          </label>
          <label>
            Company-side contact label (demo only — never sent to Kopay)
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.example" />
          </label>
          <label>
            Monthly salary (USDT)
            <input value={monthly} onChange={(e) => setMonthly(e.target.value)} inputMode="decimal" />
          </label>
          <button
            className="btn"
            onClick={() => {
              setResult(addEmployee(name, role, email, Number(monthly)));
              setName("");
              setEmail("");
            }}
          >
            Add payroll-form row
          </button>
          <p className="fine">In production Kopay receives only the employee Pay Address, amount, month, and opening date. Names, emails, and HR records stay in the company's own system; the labels above exist only in this local demo. The employee creates their own keyring on their phone. Finance never holds their keys.</p>
        </article>
      </div>

      <article className="card">
        <h2>Claim fee setting</h2>
        <p>
          Who bears the relayer/gas cost when an employee claims? The company chooses at each
          deposit's pool setup. Either way, employees never need BNB: with AnomaPay gas abstraction they only
          sign the claim intent, and the relayer fee is paid in the salary stablecoin itself.
        </p>
        <div className="checks" role="radiogroup" aria-label="Claim fee payer">
          {(
            [
              {
                value: "company",
                label: "Company pays claim fees",
                hint: "Employees receive their salary in full.",
              },
              {
                value: "employee",
                label: "Employee pays claim fees",
                hint: `Estimated ${state.pool.claimFeeEstimateUsdt.toFixed(2)} USDT (mock) deducted from each claim, shown transparently before claiming.`,
              },
            ] as { value: ClaimFeePayer; label: string; hint: string }[]
          ).map((option) => (
            <label key={option.value} className="check">
              <input
                type="radio"
                name="claimFeePayer"
                checked={state.pool.claimFeePayer === option.value}
                onChange={() => setResult(setClaimFeePayer(option.value))}
              />
              <span>
                <strong>{option.label}</strong>
                <br />
                <span className="muted">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="fine">
          This policy is part of the pool rules agreed at deposit time. It cannot be changed
          unilaterally for salary already deposited; a change applies only to the next deposit
          cycle.
        </p>
      </article>

      <article className="card">
        <h2>Payroll-form rows</h2>
        <p className="fine">Demo labels below simulate the company's own HR view. Kopay itself receives only Pay Addresses with amount, month, and opening date.</p>
        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Employee (company-side demo label)</th>
                <th>Pay Address</th>
                <th>Months</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {state.employees.map((e) => (
                <tr key={e.id}>
                  <td>
                    <strong>{eye ? "Employee" : e.name}</strong>
                    <br />
                    <span className="muted">{eye ? "role hidden" : `${e.role} · ${e.email}`}</span>
                    {e.resigned && <span className="pill warn">resigned</span>}
                  </td>
                  <td className="mono">
                    {e.payAddress ? mask(`${e.payAddress.slice(0, 18)}…`, eye) : "keyring pending"}
                  </td>
                  <td>
                    {e.months.map((m) => (
                      <span key={m.id} className={`pill status-${m.status}`}>
                        {m.label}: {eye ? "•••" : fmt(m.amount)} · {m.status}
                      </span>
                    ))}
                  </td>
                  <td>
                    <button className="btn small danger" onClick={() => setResult(cancelUnvested(e.id))}>
                      Resign: cancel unvested
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}

function Employee() {
  const { state, createKeyring, claim } = useKopay();
  const [selected, setSelected] = useState(state.employees[0]?.id ?? "");
  const [destination, setDestination] = useState("");
  const [result, setResult] = useState<ActionResult | null>(null);
  const emp = state.employees.find((e) => e.id === selected) ?? state.employees[0];
  const eye = state.publicEye;
  if (!emp) return <p>No employees yet.</p>;

  return (
    <section>
      <h1 className="pageTitle">Employee view</h1>
      <p className="lede">
        Connect your wallet, create your keyring on your phone, and claim each month when it
        opens — to any address you choose. Only your signature can claim.
      </p>
      <Notice result={result} />
      <article className="card">
        <label>
          I am (company-side demo label)
          <select value={emp.id} onChange={(e) => setSelected(e.target.value)}>
            {state.employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} — {e.role}
              </option>
            ))}
          </select>
        </label>
        {emp.payAddress ? (
          <>
            <p className="muted">Your Pay Address (share with Finance, never your keys):</p>
            <code className="payAddress">{eye ? "hidden from public eye" : emp.payAddress}</code>
          </>
        ) : (
          <>
            <p>No keyring yet on this phone.</p>
            <button className="btn" onClick={async () => setResult(await createKeyring(emp.id))}>
              Create real SDK keyring on my phone
            </button>
          </>
        )}
        <label>
          Claim destination address (any address you choose)
          <input
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="0x…"
            className="mono"
          />
        </label>
        <div className="monthGrid">
          {emp.months.map((m) => {
            const preview = claimPreview(m.amount, state.pool);
            return (
              <div key={m.id} className={`month status-${m.status}`}>
                <strong>{m.label}</strong>
                <span>{eye ? "•••• USDT" : `${fmt(m.amount)} USDT`}</span>
                <span className={`pill status-${m.status}`}>{m.status}</span>
                {m.status !== "claimed" && m.status !== "cancelled" && (
                  <dl className="kv claimPreview">
                    <dt>Salary</dt>
                    <dd>{eye ? "•••• USDT" : `${fmt(m.amount)} USDT`}</dd>
                    <dt>Claim fee (est.)</dt>
                    <dd>
                      {eye
                        ? "•••• USDT"
                        : preview.payer === "company"
                          ? `${fmt(preview.fee)} USDT — paid by the company`
                          : `−${fmt(preview.fee)} USDT — deducted from your claim`}
                    </dd>
                    <dt>You receive</dt>
                    <dd>
                      <strong>{eye ? "•••• USDT" : `${fmt(preview.received)} USDT`}</strong>
                    </dd>
                  </dl>
                )}
                {m.claimedTo && <span className="muted mono">to {m.claimedTo.slice(0, 10)}…</span>}
                <button
                  className="btn small"
                  onClick={() => setResult(claim(emp.id, m.id, destination))}
                >
                  Claim with my signature
                </button>
              </div>
            );
          })}
        </div>
        <p className="fine">
          Salary stays in crypto: Kopay never converts it to rupiah or any fiat currency. Claim fees use AnomaPay gas abstraction: you only sign the claim intent and never need
          BNB, whichever fee policy your company chose. The fee shown is a mock estimate until
          the real relayer is connected. Try claiming a locked month: it is rejected even though
          the signature is valid. Salary opens month by month, never early.
        </p>
      </article>
    </section>
  );
}

function Recovery() {
  const { state, rotateKey } = useKopay();
  const [selected, setSelected] = useState(state.employees[0]?.id ?? "");
  const [step, setStep] = useState(0);
  const [approvals, setApprovals] = useState({ hr: false, finance: false, employee: false });
  const [result, setResult] = useState<ActionResult | null>(null);
  const emp = state.employees.find((e) => e.id === selected) ?? state.employees[0];
  const approvalCount = Object.values(approvals).filter(Boolean).length;
  if (!emp) return <p>No employees yet.</p>;

  const steps = [
    "Report lost phone from the new phone",
    "Company verifies identity inside its own HR system (e.g. video call); no identity data goes to Kopay",
    "Guardians approve (2-of-3: HR, Finance, employee)",
    "Waiting period with cancellation notification",
    "Key rotates to new phone; old wallet revoked",
  ];

  return (
    <section>
      <h1 className="pageTitle">Lost-phone recovery</h1>
      <p className="lede">
        Remote recovery for employees anywhere: HR verifies identity but can never grant
        access alone. Recovery requires key 1 and key 2 — two guardian approvals from the
        2-of-3 set (HR, Finance, employee) — then a waiting period with cancellation
        notification protects against a fraudulent report. This is the one flow that needs
        human approval; Kopay stores no company KYC, profiles, or HR/Finance data.
      </p>
      <Notice result={result} />
      <article className="card">
        <label>
          Employee recovering access (company-side demo label)
          <select
            value={emp.id}
            onChange={(e) => {
              setSelected(e.target.value);
              setStep(0);
              setApprovals({ hr: false, finance: false, employee: false });
            }}
          >
            {state.employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} — {e.role}
              </option>
            ))}
          </select>
        </label>
        <ol className="steps">
          {steps.map((label, i) => (
            <li key={label} className={i < step ? "done" : i === step ? "active" : ""}>
              {label}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <button className="btn" onClick={() => setStep(1)}>
            Report lost phone
          </button>
        )}
        {step === 1 && (
          <button className="btn" onClick={() => setStep(2)}>
            Company-side identity verification done (no data sent to Kopay)
          </button>
        )}
        {step === 2 && (
          <>
            <div className="checks">
              {(["hr", "finance", "employee"] as const).map((who) => (
                <label key={who} className="check">
                  <input
                    type="checkbox"
                    checked={approvals[who]}
                    onChange={(e) => setApprovals({ ...approvals, [who]: e.target.checked })}
                  />
                  {who === "hr" ? "1 · HR" : who === "finance" ? "2 · Finance" : "3 · Employee"}
                </label>
              ))}
            </div>
            <p className="muted">
              {approvalCount}/3 approvals. Optional extra guardians: Kopay and a person the
              employee trusts. Note: HR + Finance alone reach 2-of-3, which is exactly why the
              waiting period and cancellation notification exist.
            </p>
            <button className="btn" disabled={approvalCount < 2} onClick={() => setStep(3)}>
              Start waiting period
            </button>
          </>
        )}
        {step === 3 && (
          <>
            <p>
              Waiting period running (simulated). The employee is notified on every channel and
              can cancel if this report was not theirs.
            </p>
            <button className="btn" onClick={() => setStep(4)}>
              Waiting period elapsed, no cancellation
            </button>
          </>
        )}
        {step === 4 && (
          <button
            className="btn"
            onClick={async () => {
              setResult(await rotateKey(emp.id));
              setStep(5);
            }}
          >
            Rotate key to new phone
          </button>
        )}
        {step === 5 && (
          <p className="notice ok">
            Recovery complete for {emp.name}. New Pay Address issued; the old wallet is revoked.
            Open salary months are claimable from the new phone.
          </p>
        )}
      </article>

      <article className="card">
        <h2>If an employee dies</h2>
        <p>
          Kopay has no beneficiary designation and does not handle inheritance. The process is
          handled by the company:
        </p>
        <ol className="steps">
          <li>HR or Finance obtains an official death certificate</li>
          <li>The company verifies it against its own HR record; Kopay receives only the approval result, never the certificate or employee data</li>
          <li>Guardians approve the transfer</li>
          <li>Waiting period with notification, as in lost-phone recovery</li>
          <li>Rights over the salary notes pass to the company, which can withdraw the funds</li>
        </ol>
        <p className="fine">
          After the transfer, settling matters with the employee's family is the company's
          responsibility outside Kopay.
        </p>
      </article>
    </section>
  );
}

export default function App() {
  const { state, setAdapterMode, setPublicEye } = useKopay();
  const [view, setView] = useState<View>("overview");
  const tabs: { id: View; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "company", label: "Company" },
    { id: "employee", label: "Employee" },
    { id: "recovery", label: "Recovery" },
  ];

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <img className="logo" src="/logo.svg" alt="Kopay logo" width="42" height="42" />
          <div>
            <strong>Kopay</strong>
            <span>Confidential payroll · BSC</span>
          </div>
        </div>
        <nav className="tabs">
          {tabs.map((t) => (
            <button
              key={t.id}
              className={view === t.id ? "tab active" : "tab"}
              onClick={() => setView(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="topActions">
          <label className="switch">
            <input
              type="checkbox"
              checked={state.publicEye}
              onChange={(e) => setPublicEye(e.target.checked)}
            />
            Public Eye
          </label>
          <select
            aria-label="Adapter mode"
            value={state.adapterMode}
            onChange={(e) => setAdapterMode(e.target.value as "mock" | "live")}
          >
            <option value="mock">Mock adapter</option>
            <option value="live">Live endpoints (read-only)</option>
          </select>
          <WalletButton />
        </div>
      </header>

      <main>
        {view === "overview" && <Overview />}
        {view === "company" && <Company />}
        {view === "employee" && <Employee />}
        {view === "recovery" && <Recovery />}
      </main>

      <footer>
        Kopay hackathon build — one company-owned pool contract per deposit, mock pool state, real SDK keyrings, no real funds, no mainnet transactions. Private transfers activate when Heliax credentials are confirmed.
      </footer>
    </div>
  );
}
