import { useState } from "react";
import { useKopay, type ActionResult } from "./lib/store";
import { claimPreview, fmt, mask, type ClaimFeePayer } from "./lib/model";
import { anomaConfig, probePublicEndpoints, type ProbeResult } from "./lib/anoma";

type View = "demo" | "company" | "employee" | "recovery";

function Notice({ result }: { result: ActionResult | null }) {
  if (!result) return null;
  return <div className={`notice ${result.ok ? "ok" : "err"}`}>{result.message}</div>;
}

function WhoSeesWhat() {
  const rows = [
    {
      who: "Public",
      sees: "A company deposited payroll into a pool.",
      hides: "Maya's amount and claim address stay hidden.",
    },
    {
      who: "Company",
      sees: "Its own payroll list and reporting.",
      hides: "It cannot claim Maya's vested salary for her.",
    },
    {
      who: "Maya, the employee",
      sees: "Only her own salary: 2,400 USDT for Dec 2026.",
      hides: "She never sees a co-worker's salary.",
    },
    {
      who: "Proving operator",
      sees: "When shielded transfers go live, the operator temporarily sees the unencrypted witness (sender, recipient, asset, amount), per Anoma docs.",
      hides: "That witness is not published on-chain for the public.",
    },
  ];
  return (
    <article className="card whoCard">
      <h2>Who sees what?</h2>
      <div className="whoGrid">
        {rows.map((r) => (
          <div className="whoItem" key={r.who}>
            <h3>{r.who}</h3>
            <p><strong>Sees:</strong> {r.sees}</p>
            <p><strong>Does not see / cannot do:</strong> {r.hides}</p>
          </div>
        ))}
      </div>
    </article>
  );
}

function DetailsLayer() {
  const { state } = useKopay();
  const [probes, setProbes] = useState<ProbeResult[] | null>(null);
  const [probing, setProbing] = useState(false);
  return (
    <details className="detailsLayer">
      <summary>Details for judges: pool rules, recovery, fees, and AnomaPay status</summary>
      <div className="detailsBody">
        <article className="card">
          <h2>The rules, in short</h2>
          <ul className="ticks">
            <li>Each company deposit gets its own pool contract, owned by that company. Kopay is software only, never the custodian, with no admin key.</li>
            <li>A claim signature binds company, pool, month, amount, destination, and a single-use nonce.</li>
            <li>Locked months cannot be claimed early. Vested salary belongs to the employee and never expires.</li>
            <li>On resignation, the company can cancel only unvested months.</li>
            <li>Lost phone: 2-of-3 guardian recovery (HR, Finance, employee) plus a waiting period.</li>
            <li>Salary stays in stablecoin. Service fee: 0.75% of deposits. Employees never need BNB to claim.</li>
            <li>Kopay holds no company or employee data: no KYC, names, or emails — only Pay Addresses, amounts, months, and opening dates.</li>
          </ul>
          <p className="fine">Honest limits: per-deposit pools and caps limit damage from one bug. Kopay does not promise insured funds or an unhackable system.</p>
        </article>

        <article className="card">
          <div className="rowBetween">
            <h2>AnomaPay status</h2>
            <span className="pill">Adapter: {state.adapterMode}</span>
          </div>
          <p>
            Real today: <code>@anomaorg/anoma-app-sdk@2.0.1</code> keyring and 184-character
            Pay Address run locally in this demo. Simulated today: the deposit and claim above.
            Waiting: Heliax backend, indexer, and Envio credentials for live shielded transfers.
            No real funds and no mainnet transaction are used.
          </p>
          <dl className="kv">
            <dt>Backend</dt><dd>{anomaConfig.backendUrl}</dd>
            <dt>Indexer</dt><dd>{anomaConfig.indexerUrl}</dd>
            <dt>Envio</dt><dd>{anomaConfig.envioUrl}</dd>
            <dt>Credentials</dt><dd>server-side only, never in this app (awaiting Heliax)</dd>
          </dl>
          <button
            className="btn ghost"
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
                <li key={p.name}><strong>{p.name}</strong> — {p.ok ? "reachable" : "not reachable"}: {p.detail}</li>
              ))}
            </ul>
          )}
        </article>

        <article className="card">
          <h2>Demo activity</h2>
          <ul className="log">
            {state.log.map((entry, i) => <li key={i}>{entry}</li>)}
          </ul>
        </article>
      </div>
    </details>
  );
}

function Demo() {
  const { state, createKeyring, claim } = useKopay();
  const [audience, setAudience] = useState<"maya" | "public">("maya");
  const [destination, setDestination] = useState("0x1111111111111111111111111111111111111111");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const maya = state.employees[0];
  const december = maya?.months[0];
  if (!maya || !december) return <p>Demo employee missing.</p>;
  const claimed = december.status === "claimed";
  const publicView = audience === "public";

  return (
    <section>
      <div className="hero simpleHero">
        <p className="eyebrow">Kopay · Privacy in public</p>
        <h1>One salary. Only Maya can claim it.</h1>
        <p className="oneLiner">
          Kopay lets a company pay Maya privately: the public sees a payroll deposit,
          never her amount — and only Maya's signature can claim her salary.
        </p>
        <p className="demoMeta">60-second demo · No wallet needed · No real funds</p>
      </div>

      <article className="card demoCard" aria-label="Kopay one-employee demo">
        <div className="rowBetween">
          <div>
            <p className="eyebrow">Try it</p>
            <h2>Maya's December salary</h2>
          </div>
          <div className="toggle" role="group" aria-label="Choose who is looking">
            <button className={audience === "maya" ? "toggleBtn active" : "toggleBtn"} onClick={() => setAudience("maya")}>
              Maya sees
            </button>
            <button className={audience === "public" ? "toggleBtn active" : "toggleBtn"} onClick={() => setAudience("public")}>
              Public sees
            </button>
          </div>
        </div>

        <div className="salaryCard">
          <span>{publicView ? "Employee salary" : "Maya Putri · Dec 2026"}</span>
          <strong>{publicView ? "•••• USDT" : `${fmt(december.amount)} USDT`}</strong>
          <span>{claimed ? "Claimed by Maya" : "Open to claim"} · recipient {publicView ? "hidden" : "chosen by Maya"}</span>
        </div>

        <ol className="demoSteps">
          <li className="done">
            <div><strong>1. Company deposits payroll.</strong><span>Done in this demo. The deposit is public; Maya's share is not.</span></div>
          </li>
          <li className={maya.payAddress ? "done" : "active"}>
            <div>
              <strong>2. Maya creates her key.</strong>
              <span>{maya.payAddress ? "Real Anoma SDK keyring created locally. Her Pay Address is ready." : "One tap creates a real Anoma SDK keyring on this device. No wallet, no funds."}</span>
              {maya.payAddress && !publicView && <code className="payAddress short">{maya.payAddress.slice(0, 28)}…</code>}
            </div>
            {!maya.payAddress && (
              <button
                className="btn"
                disabled={busy}
                onClick={async () => { setBusy(true); setResult(await createKeyring(maya.id)); setBusy(false); }}
              >
                {busy ? "Creating…" : "Create Maya's key"}
              </button>
            )}
          </li>
          <li className={claimed ? "done" : maya.payAddress ? "active" : ""}>
            <div>
              <strong>3. Maya claims to any address she chooses.</strong>
              <span>{claimed ? "Done. Only Maya's signature could claim it." : "The demo address below is prefilled. Maya could use any address."}</span>
              {!claimed && (
                <label>
                  Maya's claim address (demo)
                  <input value={destination} onChange={(e) => setDestination(e.target.value)} className="mono" />
                </label>
              )}
            </div>
            {!claimed && (
              <button
                className="btn"
                disabled={!maya.payAddress}
                onClick={() => setResult(claim(maya.id, december.id, destination))}
              >
                Claim Maya's salary
              </button>
            )}
          </li>
        </ol>
        <Notice result={result} />
        <p className="aha">
          {publicView
            ? "That is the point: the public sees payroll happened, not what Maya earns."
            : "Now tap “Public sees” — Maya's amount disappears."}
        </p>
      </article>

      <WhoSeesWhat />

      <article className="card honestCard">
        <h2>Honest status</h2>
        <p>
          <strong>Real:</strong> Anoma SDK v2.0.1 keyring and Pay Address, created locally above.
          <strong> Simulated:</strong> this deposit and claim.
          <strong> Waiting:</strong> Heliax backend/indexer/Envio credentials, so shielded
          transfers are not live yet. No real funds, no mainnet transaction.
        </p>
      </article>

      <DetailsLayer />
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
Optional detail: fund the pool, add a payroll row, or cancel only unvested months. Kopay receives no names, emails, or KYC.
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
Optional detail: create a real SDK keyring, then claim an open month to any address you choose. Only your signature can claim.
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
Optional detail: if Maya loses her phone, 2-of-3 guardians approve recovery, then a waiting period protects her before the key moves.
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
  const [view, setView] = useState<View>("demo");
  const tabs: { id: View; label: string }[] = [
    { id: "demo", label: "60-second demo" },
    { id: "company", label: "Company detail" },
    { id: "employee", label: "Employee detail" },
    { id: "recovery", label: "Recovery detail" },
  ];

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <img className="logo" src={`${import.meta.env.BASE_URL}logo.svg`} alt="Kopay logo" width="42" height="42" />
          <div>
            <strong>Kopay</strong>
            <span>Private salary, public proof</span>
          </div>
        </div>
        <nav className="tabs" aria-label="Kopay demo sections">
          {tabs.map((t) => (
            <button key={t.id} className={view === t.id ? "tab active" : "tab"} onClick={() => setView(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main>
        {view === "demo" && <Demo />}
        {view === "company" && <Company />}
        {view === "employee" && <Employee />}
        {view === "recovery" && <Recovery />}
      </main>

      <footer>
        Kopay demo — real SDK keyring locally, simulated deposit and claim, shielded transfers
        waiting for Heliax credentials. No real funds. No mainnet transaction.
      </footer>
    </div>
  );
}
