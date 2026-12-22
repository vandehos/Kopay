import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import {
  claimPreview,
  initialState,
  mockPayAddress,
  uid,
  type AdapterMode,
  type ClaimFeePayer,
  type KopayState,
} from "./model";
import { createSdkPayAddress } from "./anoma";

export interface ActionResult {
  ok: boolean;
  message: string;
}

interface Store {
  state: KopayState;
  setAdapterMode: (mode: AdapterMode) => void;
  setPublicEye: (on: boolean) => void;
  addEmployee: (name: string, role: string, email: string, monthly: number) => ActionResult;
  deposit: (amount: number) => ActionResult;
  setCap: (cap: number) => ActionResult;
  setClaimFeePayer: (payer: ClaimFeePayer) => ActionResult;
  createKeyring: (employeeId: string) => Promise<ActionResult>;
  claim: (employeeId: string, monthId: string, destination: string) => ActionResult;
  cancelUnvested: (employeeId: string) => ActionResult;
  rotateKey: (employeeId: string) => Promise<ActionResult>;
}

const Ctx = createContext<Store | null>(null);

export function KopayProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<KopayState>(initialState);

  const store = useMemo<Store>(() => {
    const log = (s: KopayState, entry: string): KopayState => ({
      ...s,
      log: [entry, ...s.log].slice(0, 12),
    });

    return {
      state,
      setAdapterMode: (mode) => setState((s) => ({ ...s, adapterMode: mode })),
      setPublicEye: (on) => setState((s) => ({ ...s, publicEye: on })),

      addEmployee: (name, role, email, monthly) => {
        if (!name.trim() || !email.includes("@") || monthly <= 0)
          return { ok: false, message: "A company-side demo label, contact label, and a positive salary are required. In production Kopay receives only the Pay Address, amount, month, and opening date." };
        setState((s) =>
          log(
            {
              ...s,
              employees: [
                ...s.employees,
                {
                  id: uid("emp"),
                  name: name.trim(),
                  role: role.trim() || "Team member",
                  email: email.trim(),
                  payAddress: null,
                  keyRevoked: false,
                  resigned: false,
                  months: ["Dec 2026", "Jan 2027", "Feb 2027"].map((label, i) => ({
                    id: uid("m"),
                    label,
                    amount: monthly,
                    status: i === 0 ? ("open" as const) : ("locked" as const),
                  })),
                },
              ],
            },
            `Payroll-form row added (company-side demo label: ${name.trim()}; keyring pending).`,
          ),
        );
        return { ok: true, message: `Payroll-form row added for ${name.trim()} (demo label stays company-side). They create their own keyring on their phone.` };
      },

      deposit: (amount) => {
        if (amount <= 0) return { ok: false, message: "Deposit amount must be positive." };
        if (state.pool.deposited + amount > state.pool.cap)
          return {
            ok: false,
            message: `Rejected: deposit exceeds the pool cap of ${state.pool.cap.toLocaleString()} USDT set by Finance.`,
          };
        const fee = (amount * state.pool.feePercent) / 100;
        setState((s) =>
          log(
            { ...s, pool: { ...s.pool, deposited: s.pool.deposited + amount } },
            `Finance deposited ${amount.toLocaleString()} USDT into the company-owned shielded pool (Kopay fee ${fee.toFixed(2)} USDT).`,
          ),
        );
        return { ok: true, message: `Deposited ${amount.toLocaleString()} USDT. Service fee ${fee.toFixed(2)} USDT (${state.pool.feePercent}%).` };
      },

      setCap: (cap) => {
        if (cap < state.pool.deposited)
          return { ok: false, message: "Cap cannot be lower than the amount already deposited." };
        setState((s) => log({ ...s, pool: { ...s.pool, cap } }, `Pool cap set to ${cap.toLocaleString()} USDT.`));
        return { ok: true, message: `Pool cap updated to ${cap.toLocaleString()} USDT.` };
      },

      setClaimFeePayer: (payer) => {
        if (payer === state.pool.claimFeePayer)
          return {
            ok: true,
            message:
              payer === "company"
                ? "Already set: the company pays claim fees, employees receive salary in full."
                : "Already set: claim fees are deducted from the employee's claim in USDT.",
          };
        setState((s) =>
          log(
            { ...s, pool: { ...s.pool, claimFeePayer: payer } },
            payer === "company"
              ? "Claim-fee policy set: company pays claim fees; employees receive salary in full (applies to the next deposit cycle)."
              : "Claim-fee policy set: claim fees deducted from the employee's claim in USDT, shown before claiming (applies to the next deposit cycle).",
          ),
        );
        return {
          ok: true,
          message:
            payer === "company"
              ? "Company pays claim fees: employees receive salary in full and never need BNB. Applies to the next deposit cycle; salary already deposited keeps its agreed rules."
              : "Employee pays claim fees: the estimated fee is deducted in USDT and shown before claiming; employees still never need BNB. Applies to the next deposit cycle; salary already deposited keeps its agreed rules.",
        };
      },

      createKeyring: async (employeeId) => {
        try {
          const { payAddress, valid } = await createSdkPayAddress();
          if (!valid) throw new Error("SDK Pay Address failed validation");
          setState((s) =>
            log(
              {
                ...s,
                employees: s.employees.map((e) =>
                  e.id === employeeId ? { ...e, payAddress, keyRevoked: false } : e,
                ),
              },
              "Employee created a real Anoma SDK keyring locally; Pay Address issued.",
            ),
          );
          return { ok: true, message: "Real Anoma SDK keyring created locally. Pay Address is ready to share with Finance." };
        } catch (err) {
          setState((s) =>
            log(
              {
                ...s,
                employees: s.employees.map((e) =>
                  e.id === employeeId ? { ...e, payAddress: mockPayAddress(), keyRevoked: false } : e,
                ),
              },
              "SDK keyring failed; mock Pay Address issued as fallback.",
            ),
          );
          return { ok: false, message: `SDK keyring failed (${err instanceof Error ? err.message : String(err)}); mock Pay Address issued instead.` };
        }
      },

      claim: (employeeId, monthId, destination) => {
        const emp = state.employees.find((e) => e.id === employeeId);
        const month = emp?.months.find((m) => m.id === monthId);
        if (!emp || !month) return { ok: false, message: "Employee or salary month not found." };
        if (!emp.payAddress || emp.keyRevoked)
          return { ok: false, message: "No active keyring. Create or recover the employee key first." };
        if (!/^0x[0-9a-fA-F]{40}$/.test(destination.trim()))
          return { ok: false, message: "Destination must be a valid EVM address (0x + 40 hex chars). Any address the employee chooses is allowed." };
        if (month.status === "locked")
          return {
            ok: false,
            message: `Rejected: ${month.label} salary is not due yet. A valid signature cannot claim a locked month early.`,
          };
        if (month.status === "cancelled")
          return { ok: false, message: `Rejected: ${month.label} was cancelled before vesting and returned to the company.` };
        if (month.status === "claimed")
          return { ok: false, message: `${month.label} was already claimed. Salary notes are single-use.` };
        const preview = claimPreview(month.amount, state.pool);
        setState((s) =>
          log(
            {
              ...s,
              employees: s.employees.map((e) =>
                e.id === employeeId
                  ? {
                      ...e,
                      months: e.months.map((m) =>
                        m.id === monthId ? { ...m, status: "claimed" as const, claimedTo: destination.trim() } : m,
                      ),
                    }
                  : e,
              ),
            },
            `${emp.name} claimed ${month.label} salary to a self-chosen address (amount hidden from public; claim fee ${preview.payer === "company" ? "paid by the company" : "deducted from the claim in USDT"}).`,
          ),
        );
        return {
          ok: true,
          message:
            preview.payer === "company"
              ? `${month.label} salary claimed to ${destination.trim().slice(0, 10)}… You received ${preview.received.toLocaleString()} USDT in full; the company paid the claim fee. Only your signature could do this.`
              : `${month.label} salary claimed to ${destination.trim().slice(0, 10)}… You received ${preview.received.toLocaleString()} USDT after the ${preview.fee.toFixed(2)} USDT claim fee (mock estimate). Only your signature could do this.`,
        };
      },

      cancelUnvested: (employeeId) => {
        const emp = state.employees.find((e) => e.id === employeeId);
        if (!emp) return { ok: false, message: "Employee not found." };
        const unvested = emp.months.filter((m) => m.status === "locked");
        if (unvested.length === 0)
          return { ok: false, message: "No unvested months to cancel. Vested salary always belongs to the employee." };
        const returned = unvested.reduce((sum, m) => sum + m.amount, 0);
        setState((s) =>
          log(
            {
              ...s,
              pool: { ...s.pool, deposited: s.pool.deposited - returned },
              employees: s.employees.map((e) =>
                e.id === employeeId
                  ? {
                      ...e,
                      resigned: true,
                      months: e.months.map((m) =>
                        m.status === "locked" ? { ...m, status: "cancelled" as const } : m,
                      ),
                    }
                  : e,
              ),
            },
            `Finance cancelled ${unvested.length} unvested month(s) for ${emp.name}; ${returned.toLocaleString()} USDT returned to the company.`,
          ),
        );
        return {
          ok: true,
          message: `Cancelled ${unvested.length} unvested month(s); ${returned.toLocaleString()} USDT returned. Open months stay ${emp.name}'s.`,
        };
      },

      rotateKey: async (employeeId) => {
        let payAddress: string;
        let real = true;
        try {
          payAddress = (await createSdkPayAddress()).payAddress;
        } catch {
          payAddress = mockPayAddress();
          real = false;
        }
        setState((s) =>
          log(
            {
              ...s,
              employees: s.employees.map((e) =>
                e.id === employeeId ? { ...e, payAddress, keyRevoked: false } : e,
              ),
            },
            `Recovery complete: key rotated to the new phone (${real ? "real SDK keyring" : "mock fallback"}), old wallet revoked.`,
          ),
        );
        return { ok: true, message: "Key rotated to the new phone. The old wallet is revoked and can no longer claim." };
      },
    };
  }, [state]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useKopay(): Store {
  const store = useContext(Ctx);
  if (!store) throw new Error("useKopay must be used inside KopayProvider");
  return store;
}
