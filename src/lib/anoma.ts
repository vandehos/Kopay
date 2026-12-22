// AnomaPay adapter configuration.
//
// Public endpoints below are taken verbatim from the official Anoma docs
// (docs.anoma.net/build-simple-app, "Define your configuration"). The docs
// prerequisite still says "contact Heliax for credentials", so these public
// endpoints may be allowlisted or rate-limited; Kopay treats them as
// read-only probes until Heliax confirms hackathon access.
//
// SDK: @anomaorg/anoma-app-sdk@2.0.1 (installed, executed read-only on
// 18 Dec 2026 after explicit confirmation). Runtime findings vs the docs:
//   initSdk()                          — WASM init (docs call it initWasm)
//   createUserKeyring()                — local keyring, works offline
//   getPayAddressFromKeyring(keyring)  — real 184-char Pay Address, verified
//   isValidPayAddress / decodePayAddress — verified round-trip
//   allSupportedChains / IndexerClient / EnvioClient / TransferBackendClient
//     do NOT exist in v2.0.1 exports. Chain config (incl. BSC
//     forwarderAddress) is a SupportedChainConfig supplied by the backend
//     network-configuration response, so it needs backend access.
//
// No mainnet transaction is ever sent from this build. Live mode only runs
// read-only endpoint probes; value-moving calls stay disabled until Heliax
// credentials and an explicit go-ahead exist.

export interface AnomaConfig {
  backendUrl: string;
  indexerUrl: string;
  envioUrl: string;
  permit2Address: `0x${string}`;
  permit2DeadlineOffset: number;
  // No apiKey field here on purpose: anything prefixed VITE_ is bundled
  // into the public client JavaScript. Heliax credentials, once issued,
  // live only on Kopay's private server/relayer, never in this app.
}

export const anomaConfig: AnomaConfig = {
  backendUrl: import.meta.env.VITE_ANOMA_BACKEND_URL ?? "https://backend.anoma.money",
  indexerUrl: import.meta.env.VITE_ANOMA_INDEXER_URL ?? "https://indexer.anoma.money",
  envioUrl: import.meta.env.VITE_ANOMA_ENVIO_URL ?? "https://envio.anoma.money/v1/graphql",
  permit2Address: "0x000000000022D473030F116dDEE9F6B43aC78BA3",
  permit2DeadlineOffset: 1_800_000, // 30 minutes, per docs example
};

export interface ProbeResult {
  name: string;
  url: string;
  ok: boolean;
  detail: string;
}

async function probe(name: string, url: string, init?: RequestInit): Promise<ProbeResult> {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
    const text = (await res.text()).slice(0, 160);
    return {
      name,
      url,
      ok: res.ok,
      detail: `HTTP ${res.status}${text ? ` — ${text}` : ""}`,
    };
  } catch (err) {
    return {
      name,
      url,
      ok: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Read-only reachability probes. Sends no credentials and no transactions. */
export async function probePublicEndpoints(): Promise<ProbeResult[]> {
  return Promise.all([
    probe("Backend", anomaConfig.backendUrl),
    probe("Indexer", anomaConfig.indexerUrl),
    probe("Envio GraphQL", anomaConfig.envioUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "{ __typename }" }),
    }),
  ]);
}

export interface SdkKeyringResult {
  payAddress: string;
  valid: boolean;
  wasmInit: "ok" | "failed";
}

/**
 * Create a REAL Anoma keyring + Pay Address locally with the SDK.
 * No network, no funds, no transaction. The keyring itself is not stored
 * by this skeleton (production: passkey-derived, on the employee's phone);
 * only the public Pay Address enters app state.
 */
export async function createSdkPayAddress(): Promise<SdkKeyringResult> {
  const sdk = await import("@anomaorg/anoma-app-sdk");
  let wasmInit: "ok" | "failed" = "ok";
  try {
    await sdk.initSdk();
  } catch {
    // Keyring derivation is pure JS (@noble) and works without WASM;
    // WASM is needed for resource/proof operations, not key generation.
    wasmInit = "failed";
  }
  const keyring = sdk.createUserKeyring();
  const payAddress = sdk.getPayAddressFromKeyring(keyring);
  return { payAddress, valid: sdk.isValidPayAddress(payAddress), wasmInit };
}
