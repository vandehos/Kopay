// Kopay domain model + single-source mock state.
// All amounts are USDT on BSC. This state is a local mock until the
// AnomaPay adapter is wired with Heliax credentials (see lib/anoma.ts).

export type MonthStatus = "open" | "locked" | "claimed" | "cancelled";

export interface SalaryMonth {
  id: string;
  label: string; // e.g. "Dec 2026"
  amount: number;
  status: MonthStatus;
  claimedTo?: string;
}

/** Demo-only company-side labels. In production Kopay never receives or
 *  stores employee names, roles, or emails — only Pay Addresses with
 *  amount, month, and opening date. Company/employee data stays with
 *  the company. */
export interface Employee {
  id: string;
  name: string;
  role: string;
  email: string;
  payAddress: string | null; // null until the employee creates a keyring
  keyRevoked: boolean;
  resigned: boolean;
  months: SalaryMonth[];
}

/** Who bears the relayer/gas cost of an employee claim. Chosen by the
 *  company at pool setup (founder decision): some companies cover it so
 *  employees receive salary in full, others deduct it from the claim.
 *  Either way the employee never needs BNB — AnomaPay gas abstraction
 *  lets the relayer fee be paid in the salary stablecoin itself. */
export type ClaimFeePayer = "company" | "employee";

export interface Pool {
  companyName: string;
  cap: number; // hard pool limit set by Finance; deposits above it are rejected
  deposited: number;
  feePercent: number; // Kopay service fee on deposits: 0.75%
  claimFeePayer: ClaimFeePayer; // default "company": employees receive salary in full
  claimFeeEstimateUsdt: number; // mock relayer-fee estimate until Heliax relayer is wired
}

/** Claim preview under the pool's active fee policy. */
export function claimPreview(amount: number, pool: Pool) {
  const fee = pool.claimFeeEstimateUsdt;
  const received = pool.claimFeePayer === "company" ? amount : Math.max(0, amount - fee);
  return { fee, received, payer: pool.claimFeePayer };
}

export type AdapterMode = "mock" | "live";

export interface KopayState {
  pool: Pool;
  employees: Employee[];
  adapterMode: AdapterMode;
  publicEye: boolean; // true = what the public sees; false = owner view
  log: string[];
}

let counter = 100;
export const uid = (prefix: string) => `${prefix}-${++counter}`;

/** Local mock Pay Address. The real one comes from the Anoma SDK keyring
 *  (getPayAddressFromKeyring) once the SDK integration is enabled. */
export function mockPayAddress(): string {
  const bytes = new Uint8Array(90);
  crypto.getRandomValues(bytes);
  const b64 = btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
  return `kopay_mock_${b64}`;
}

const months = (amount: number): SalaryMonth[] => [
  { id: uid("m"), label: "Dec 2026", amount, status: "open" },
  { id: uid("m"), label: "Jan 2027", amount, status: "locked" },
  { id: uid("m"), label: "Feb 2027", amount, status: "locked" },
];

export const initialState: KopayState = {
  pool: {
    companyName: "Nusantara Labs",
    cap: 20000,
    deposited: 17100,
    feePercent: 0.75,
    claimFeePayer: "company",
    claimFeeEstimateUsdt: 0.35,
  },
  adapterMode: "mock",
  publicEye: true,
  log: ["Company-owned pool funded by Finance: 17,100 USDT for 3 employees × 3 months (mock state)."],
  employees: [
    {
      id: "emp-maya",
      name: "Maya Putri",
      role: "Product Designer",
      email: "maya@nusantara.example",
      payAddress: null,
      keyRevoked: false,
      resigned: false,
      months: months(2400),
    },
    {
      id: "emp-daniel",
      name: "Daniel Chen",
      role: "Backend Engineer",
      email: "daniel@nusantara.example",
      payAddress: null,
      keyRevoked: false,
      resigned: false,
      months: months(2400),
    },
    {
      id: "emp-nadia",
      name: "Nadia Rahman",
      role: "QA Engineer",
      email: "nadia@nusantara.example",
      payAddress: null,
      keyRevoked: false,
      resigned: false,
      months: months(900),
    },
  ],
};

export const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export const mask = (value: string, publicEye: boolean) =>
  publicEye ? "••••••" : value;
