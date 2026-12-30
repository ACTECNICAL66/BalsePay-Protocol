<div align="center">

# BalsePay Protocol

### Multi-recipient Stellar payments, prepared with care and signed by you.

**Prepare · Review · Approve in your wallet · Verify by hash**

[![Frontend CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/frontend-ci.yml)
[![Testnet API CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/backend.yml/badge.svg)](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/backend.yml)
[![Vault CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/vault-ci.yml/badge.svg)](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/vault-ci.yml)
[![Static site CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/static.yml/badge.svg)](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/static.yml)

[**Open BalsePay**](https://balsepay-protocol.vercel.app/) · [Demo](https://balsepay-protocol.vercel.app/#demo) · [Verify Testnet evidence](#one-click-testnet-verification) · [Testnet setup](docs/TESTNET-GUIA.md) · [Recovery runbook](docs/RECUPERACION-OPERATIVA.md) · [Production readiness audit](docs/PRODUCTION-READINESS-AUDIT.md) · [Full Orbit pack](docs/FULL-ORBIT-SUBMISSION.md) · [Español](README.es.md)

</div>

## One-click Testnet verification

- **Live app/demo entry:** [Open BalsePay](https://balsepay-protocol.vercel.app/) · [Demo section](https://balsepay-protocol.vercel.app/#demo)
- **Vault Contract ID:** [CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F](https://stellar.expert/explorer/testnet/contract/CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F) (deployment only; no lifecycle claim).
- **Historical multi-payment:** [successful Testnet transaction](https://stellar.expert/explorer/testnet/tx/b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df), ledger `6459921`; operator-provided history, not part of a new recording.
- **Vault creation:** [successful Testnet transaction](https://stellar.expert/explorer/testnet/tx/597374048354d58374761a42268f07080e297e9bbd2e03648ce0ef2ef2321758); proves creation only.

From a clean clone, this read-only command checks the historical payment hash against Testnet Horizon (Node.js 22; network access required):

```sh
node scripts/testnet/verify.mjs horizon b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df
```

The command verifies network/hash/status/ledger; it does not verify payment intent or the Vault lifecycle. Cross-check operation details in the linked Stellar Expert page. No signing or transaction submission occurs.

**Environment:** no secret is needed for this verifier or the frontend demo. `frontend/.env.example` contains only public Testnet identifiers/configuration; `backend/.env.example` contains unmistakable placeholders, not usable credentials. Never copy real secrets into either example or a `VITE_` variable.

## On-Chain & Live Verification — submission status

| Evidence field | Current reference | Verification boundary |
| --- | --- | --- |
| **What it is** | Open-source Stellar app to prepare/review multi-recipient payments, approve in Freighter, and verify public operations by hash. | Testnet prototype; not a production payment processor. |
| **Live app** | [balsepay-protocol.vercel.app](https://balsepay-protocol.vercel.app/) | Verify the production deployment's commit in Vercel before evaluation. |
| **Soroban Testnet Contract ID** | [CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F](https://stellar.expert/explorer/testnet/contract/CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F) | Stellar Expert shows the contract created from WASM hash `6758620b27da60803b64bad50b97fcd6c0e1131e5753c290ffa152555063ca56`. Experimental and unaudited; Testnet only. |
| **Verify a multi-payment** | [Successful Testnet transaction](https://stellar.expert/explorer/testnet/tx/b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df) · ledger `6459921` · 3 XLM payments to 2 destinations. | Operator-provided historical transaction; Stellar Expert confirms success and operations. Not a transaction made during a new demo recording. The operator confirms the displayed date is correct. |
| **Verify Vault deployment** | [Contract creation](https://stellar.expert/explorer/testnet/tx/597374048354d58374761a42268f07080e297e9bbd2e03648ce0ef2ef2321758) · [WASM upload](https://stellar.expert/explorer/testnet/tx/0670b016be5d4c3d2189b3912169b63d2f7aa96adc1b51a5e7cc7a4967212c34) | Both show Successful in Stellar Expert Testnet. Deployment does not demonstrate a timelock/escrow lifecycle or audit. |
| **Video** | [BalsePay demo walkthrough](frontend/public/media/balsepay-demo.mp4) | One local video asset; illustrated walkthrough, not a continuous wallet-to-chain recording. No external YouTube/Loom URL is published. |

> **Submission status:** Testnet prototype with passing automated tests and documented historical on-chain evidence; Mainnet remains blocked pending independent audit, operational controls, and full end-to-end validation. Automated tests do not prove live timelock/escrow execution or a fresh wallet-to-explorer run.
>
> **Judge-facing status:** automated checks are not on-chain evidence. Distinguish operator-provided history from a fresh, judge-reproducible wallet-to-explorer walkthrough.

> **Prototype — start on Stellar Testnet.** BalsePay does not ask for or store seed phrases/private keys; Freighter presents and signs transactions. This is not a production payment processor. The Vault deployment is linked above, but the app's contract/token configuration and end-to-end timelock/escrow interactions still require verification. Both Soroban paths are experimental and unaudited, require explicit operator verification and Freighter approval, and must not be used with real funds.

![BalsePay landing page](docs/capturas/portada.webp)

*Product landing-page screenshot. It illustrates the interface, not an on-chain payment.*

## What BalsePay does

BalsePay brings multi-recipient payment preparation, wallet approval, and public transaction lookup into one Stellar-focused interface. Import or paste a recipient list, review the details, approve the transaction in Freighter, and inspect its hash and payment operations afterward. The local Quick-Fill parser converts text containing Stellar addresses and amounts into editable rows; it does not infer identities, sign, or submit. The backend's Testnet-only `POST /api/agent/batch-intent` prepares unsigned batch XDR and can verify a submitted hash against Horizon; it is not autonomous payment or a complete x402 facilitator.

### A concrete LATAM use case (illustrative, not market validation)

A neighborhood cooperative, community kitchen, or small Córdoba merchant may need to reimburse several people or distribute shared expenses. BalsePay's payment flow lets an organizer prepare recipient rows, review the amounts, approve in their wallet, and share one public transaction hash for later inspection. This is an example of a possible use, not a claim of current customers or measured savings. The Soroban escrow is experimental and is not demonstrated as a working flow.

### Why Stellar and Soroban

- Stellar combines a public settlement ledger with atomic multi-operation payment transactions, so a reviewed batch can settle together and be checked by one public hash.
- Freighter keeps signing with the user; Soroban adds programmable, ledger-time authorization for experimental timelock and escrow use cases.
- A conventional database can track proposals, but it cannot itself provide public, independently queryable Stellar settlement; these features still require wallet approval, network availability, and careful contract review.

**Mixtape 2026 fit:** BalsePay is a wallet-to-settlement integration layer: it combines Stellar multi-operation payments, Freighter approval, public hash-based receipts, SEP-7 payment requests, and SEP-53 signed proposals. Soroban is the programmable-contract extension point for the Vault; its end-to-end timelock/escrow lifecycle remains unproven and is roadmap, not a live capability claim.

| Prepare | Review & approve | Verify |
| --- | --- | --- |
| Paste destination/amount rows, use Quick-Fill text parsing, or import CSV/TSV for up to 100 recipients. Optional local guardrails can cap batch and per-recipient amounts, track same-day spend from this device's recent receipts, and restrict destination addresses before Freighter opens. On Testnet, issued-asset batches can run a read-only Horizon trustline preflight for every recipient; missing, unfunded, or uncheckable accounts block sending until resolved. These browser-side controls are not on-chain spending limits and the preflight does not validate issuer legitimacy. | Check recipients, amounts, asset, network, memo, and Horizon's recent P70/base-fee estimate (per-operation rate × operation count) before signing in Freighter. The final charged fee may change before inclusion. Repeated destination addresses are called out by row and require explicit acknowledgement; BalsePay never silently merges them. | Look up a transaction by public hash, including its operations, through read-only Horizon queries. Split-payment receipts can be exported as CSV (one row per recipient, transaction-level atomic status, and Horizon fee/time only when returned). |

**Soroban features (experimental):** XLM timelock creates a token deposit addressed by `(depositor, nonce)`; only the named beneficiary may withdraw at or after the ledger unlock timestamp. USDC escrow is a separate SEP-41/SAC flow where the buyer authorizes release to the seller or refund at/after the deadline. Both are Testnet-only client integrations, gated on configured contract/token IDs and manual Freighter authorization. The Vault contract is deployed on Testnet, but neither end-to-end flow has been demonstrated here. They are unaudited and do not provide arbitration, milestone payments, or automatic execution. Do not use real funds.
![BalsePay account dashboard showing Testnet and a disconnected wallet](docs/capturas/panel.webp)

*Dashboard screenshot in the disconnected-wallet state. Balances appear only after connecting a wallet; this screenshot is not payment evidence.*

### The payment flow

```mermaid
flowchart LR
    A[Prepare recipient list] --> B[Validate and review]
    B --> C[Freighter shows transaction]
    C -->|User approves and signs| D[Signed transaction]
    D --> E[Submit to Stellar via Horizon]
    E --> F[Transaction hash]
    F --> G[Public receipt lookup]
    G --> H[Transaction and operations]
```

BalsePay prepares the transaction; Freighter controls the signature. A hash lookup retrieves public network data and can show transaction operations without local browser history. Horizon data does not prove a payment's commercial purpose or delivery of goods/services.

### Requests are not payments

```mermaid
flowchart LR
    P[Create payment request] --> L[Share link or QR]
    L --> R[Recipient reviews details]
    R --> W[Recipient chooses wallet and signs]
    W --> T[Only then can a payment be submitted]
```

Links and QR codes share request details; they do **not** move funds. The recipient must review and authorize any payment in their wallet.

## Try it

### Run the frontend locally

Requirements: Git, Node.js **22.22.3** (or Node 22.13+) and npm. The repository's `.nvmrc` pins the CI/dev baseline; with nvm, run `nvm use` from the repository root. Freighter is optional for exploring the interface and required for wallet signing.

```bash
git clone https://github.com/ACTECNICAL66/BalsePay-Protocol.git
cd BalsePay-Protocol/frontend
npm ci
npm run dev
```

For the experimental Vault client, copy `.env.example` to `.env.local` from the `frontend/` directory; its public Testnet Contract ID is verified in the evidence log. This is optional for exploring the rest of the app and requires no secrets. Open the URL printed by Vite (normally `http://localhost:5173`). The frontend can be explored without configuring the backend. The Testnet API/checkout and wallet-authenticated community chat are separate backend features; a static frontend does not start the backend. The community chat persists messages and unique nicknames in the backend SQLite database, authenticates writes with a short-lived single-use nonce and a Freighter SEP-53 message signature, and refreshes the feed every 8 seconds (periodic polling, not realtime). Public posts are visible to anyone; do not include private information. The in-memory write limit resets on backend restart and is not a substitute for production abuse controls. For local API configuration, copy `backend/.env.example` as a reference (do not commit real secrets); the server currently reads environment variables directly and does not automatically load a `.env` file.

### Test a payment on Testnet

1. Select **Testnet** in both BalsePay and Freighter.
2. Connect a funded test account. The faucet shortcut is Testnet-only and opens Stellar Friendbot.
3. Prepare a small batch using test assets; verify each destination and amount.
4. Review network, asset, memo, and fee before approving in Freighter.
5. After submission, inspect the exact hash and every operation in a Testnet explorer. If the outcome is uncertain, check the hash before retrying.

Never enter a seed phrase, private key, or secret into BalsePay or this repository. See the [step-by-step Testnet guide](docs/TESTNET-GUIA.md). The Testnet network and UI configuration persist in local storage; the last public address/nickname are only a convenience cache. Reconnecting still requires an explicit Freighter action. “Cerrar sesión” clears that cache and local connection state; it does not revoke Freighter's browser-extension permission.

### Community profile and chat

When the backend is running behind the Vite `/api` proxy (default target `http://127.0.0.1:8787`), or a separately hosted chat API is configured using `VITE_COMMUNITY_API_BASE` and matching `BALSEPAY_COMMUNITY_ORIGIN`, the community panel supports globally unique alphanumeric nicknames (3–20 characters) and signed messages (up to 280 characters). Set up the backend according to [`backend/README.md`](backend/README.md), then use “Guardar apodo” or “Firmar y enviar”; Freighter displays the exact message to be signed. The signature authenticates control of the public key, not the content's truth. Chat is public and periodically polled; it is not encrypted, private, or realtime. Rate limits are per-process and reset on restart.

## Development checks

From `frontend/`:

```bash
npm test
npm run build
```

From `backend/`:

```bash
npm ci
npm test
```

From the repository root, run the read-only evidence-verifier tests:

```bash
node --test scripts/testnet/*.test.mjs
```

The existing GitHub Actions workflows run frontend tests/coverage/build, backend tests, and Soroban Rust tests/Clippy/WASM build. Contract checks require Rust 1.92.0 and Stellar CLI 30.0.1 as configured in CI. Tests and CI do not send transactions, prove on-chain behavior, or constitute an independent security audit. Evidence-verifier tests use mocks.

## Evidence and limitations

The app also offers an opt-in batch preflight with per-recipient trustline results, local policy/duplicate state, and a recent Horizon fee estimate. Its downloadable JSON manifest is time-stamped and explicitly records that it contains no transaction hash or on-chain proof. The account activity panel queries Horizon payment operations with status/asset/date filters and pagination, separately from locally saved receipts. Payment templates and reorderable quick links stay in this browser; they never sign or submit a transaction. The account balance chart appears only after enough local observations and is not a continuous ledger history. The local treasury-safety quiz is educational only and has no external leaderboard or rewards.

The [transaction evidence log](docs/DEPLOYMENT_TXS.md) records operator-provided Testnet activity and explains its provenance and limitations. The recorded hashes include single-payment and API/script activity; they are **not** evidence of a judge-reproduced multi-recipient web flow. Do not use unrelated hashes as proof of the batch demo.

- BalsePay is a prototype under development, not a production payment processor.
- Payment requests/QR codes do not themselves transfer funds.
- Public Horizon data confirms network records and operations, not commercial intent.
- The Vault contract has tests and CI, and its Testnet deployment is linked in the verification table above. The frontend client has XLM timelock and USDC SAC escrow calls, but no live timelock/escrow interaction is recorded; both flows remain experimental and unaudited. No Mainnet-readiness claim is made.
- CI, Testnet success, and checklists do not replace independent security review.

## Project structure

| Path | Purpose |
| --- | --- |
| `frontend/` | React/TypeScript Stellar web application. |
| `backend/` | Prototype API and Testnet checkout. |
| `contracts/vault/` | Experimental Soroban Vault contract. |
| `scripts/testnet/` | Read-only transaction-evidence verifier and tests. |
| `docs/` | Setup guides, evidence scope, security notes, and demo materials. |

## Hackathon materials

- [Full Orbit submission brief](docs/FULL-ORBIT-SUBMISSION.md)
- [Branch work log and scope](docs/FULL-ORBIT-BUILD-LOG.md)
- [DoraHacks BUIDL draft](docs/FULL-ORBIT-DORAHACKS-DRAFT.md) — draft only; add verified multi-payment evidence before submission.
- [Timed demo script](docs/FULL-ORBIT-DEMO-SCRIPT.md)
- [User-test sheet](docs/FULL-ORBIT-USER-TEST.md)
- [Testnet evidence log](docs/DEPLOYMENT_TXS.md)
- [Reproducible verification log](docs/TESTNET-VERIFICATION-LOG.md)
- [Evidence verifier implementation](scripts/testnet/evidence.mjs) · [verifier tests](scripts/testnet/evidence.test.mjs) · [secret-safety tests](scripts/testnet/evidence-safety.test.mjs)
- [SQLite backup implementation](backend/src/backup.js) · [Operational recovery runbook](docs/RECUPERACION-OPERATIVA.md)
- [Demo fallback for slow Testnet/RPC](docs/DEMO-FALLBACK.md)

## Languages

- **English:** this README
- [Español](README.es.md)
