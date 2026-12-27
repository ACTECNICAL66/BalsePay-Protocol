<div align="center">

# BalsePay Protocol

### Multi-recipient Stellar payments, prepared with care and signed by you.

**Prepare · Review · Approve in your wallet · Verify by hash**

[![Frontend CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/frontend-ci.yml)
[![Testnet API CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/backend.yml/badge.svg)](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/backend.yml)
[![Vault CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/vault-ci.yml/badge.svg)](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/vault-ci.yml)

[**Open BalsePay**](https://balsepay-protocol.vercel.app/) · [Demo](https://balsepay-protocol.vercel.app/#demo) · [Testnet guide](docs/TESTNET-GUIA.md) · [Full Orbit pack](docs/FULL-ORBIT-SUBMISSION.md) · [Español](README.es.md)

</div>

## On-Chain & Live Verification — submission status

| Evidence field | Current reference | Verification boundary |
| --- | --- | --- |
| **Live Demo URL** | [balsepay-protocol.vercel.app](https://balsepay-protocol.vercel.app/) | URL currently documented for the app. Confirm the live site serves the exact submission build before sending judges this link. |
| **Video Demo URL** | [Narrated 4:10 MP4 in this repository](frontend/public/media/balsepay-demo.mp4) | No external video-hosting URL is published yet. This is an illustrated product walkthrough, not a continuous wallet recording or proof of a real transfer. |
| **Soroban Contract ID** | **No verified Contract ID configured for this submission.** | The Vault is experimental; no deployment or independent audit is claimed. Do not substitute an example `C…` value. |
| **Stellar Testnet transaction hash** | [Operator-provided hash in Stellar Expert](https://stellar.expert/explorer/testnet/tx/b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df) · `b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df` | The evidence log reports Successful, but its recorded explorer date (26 Dec 2026) is later than this preparation's 13 Dec 2026 reference. Reconcile the timestamp and independently inspect the operations before claiming eligibility; this hash alone does not prove the web batch flow. |

> **Judge-facing status:** automated checks are not on-chain evidence. Distinguish operator-provided history from a fresh, judge-reproducible wallet-to-explorer walkthrough.

> **Prototype — start on Stellar Testnet.** BalsePay does not ask for or store seed phrases/private keys; Freighter presents and signs transactions. This is not a production payment processor. The frontend now contains experimental Soroban client flows for XLM timelock and USDC SAC escrow, but this repo has no independently verified Vault deployment configured. An ID-shaped value does not prove the deployed WASM/token. Both paths are unaudited, require explicit operator verification and Freighter approval, and must not be used with real funds.

![BalsePay landing page](docs/capturas/portada.webp)

*Product landing-page screenshot. It illustrates the interface, not an on-chain payment.*

## What BalsePay does

BalsePay brings multi-recipient payment preparation, wallet approval, and public transaction lookup into one Stellar-focused interface. Import or paste a recipient list, review the details, approve the transaction in Freighter, and inspect its hash and payment operations afterward. The local Quick-Fill parser converts text containing Stellar addresses and amounts into editable rows; it does not infer identities, sign, or submit. The backend's Testnet-only `POST /api/agent/batch-intent` can prepare an unsigned batch XDR and return HTTP 402, then verify a submitted transaction hash against Horizon. It is x402-style preparation/verification, not an autonomous payment or complete facilitator. The market page includes selected-asset Binance Spot candlesticks (WebSocket with a 3-second REST fallback when the stream is unavailable) and a public order-book snapshot for supported symbols. CoinGecko market tables and seven-day sparklines are periodic reference data, not real-time feeds.

| Prepare | Review & approve | Verify |
| --- | --- | --- |
| Paste destination/amount rows, use Quick-Fill text parsing, or import CSV/TSV for up to 100 recipients. Optional local guardrails can cap batch and per-recipient amounts, track same-day spend from this device's recent receipts, and restrict destination addresses before Freighter opens. On Testnet, issued-asset batches can run a read-only Horizon trustline preflight for every recipient; missing, unfunded, or uncheckable accounts block sending until resolved. These browser-side controls are not on-chain spending limits and the preflight does not validate issuer legitimacy. | Check recipients, amounts, asset, network, memo, and Horizon's recent P70/base-fee estimate (per-operation rate × operation count) before signing in Freighter. The final charged fee may change before inclusion. Repeated destination addresses are called out by row and require explicit acknowledgement; BalsePay never silently merges them. | Look up a transaction by public hash, including its operations, through read-only Horizon queries. Split-payment receipts can be exported as CSV (one row per recipient, transaction-level atomic status, and Horizon fee/time only when returned). |

**Soroban features (experimental):** XLM timelock creates a token deposit addressed by `(depositor, nonce)`; only the named beneficiary may withdraw at or after the ledger unlock timestamp. USDC escrow is a separate SEP-41/SAC flow where the buyer authorizes release to the seller or refund at/after the deadline. Both are Testnet-only client integrations, gated on operator-configured contract/token IDs and manual Freighter authorization. They are not audited, not verified as deployed in this repository, and do not provide arbitration, milestone payments, or automatic execution. Do not use real funds.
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

Open the URL printed by Vite (normally `http://localhost:5173`). The frontend can be explored without configuring the backend. The Testnet API/checkout and wallet-authenticated community chat are separate backend features; a static frontend does not start the backend. The community chat persists messages and unique nicknames in the backend SQLite database, authenticates writes with a short-lived single-use nonce and a Freighter SEP-53 message signature, and refreshes the feed every 8 seconds (periodic polling, not realtime). Public posts are visible to anyone; do not include private information. The in-memory write limit resets on backend restart and is not a substitute for production abuse controls. For local API configuration, copy `backend/.env.example` as a reference (do not commit real secrets); the server currently reads environment variables directly and does not automatically load a `.env` file.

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
- The Vault contract has tests and CI. The frontend client now has XLM timelock create/read/withdraw calls and USDC SAC escrow calls behind configured Testnet IDs. No verified Vault deployment or live timelock/escrow transaction is recorded here; both are experimental and unaudited. No Mainnet-readiness claim is made.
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
- [DoraHacks BUIDL draft](docs/FULL-ORBIT-DORAHACKS-DRAFT.md) — draft only; add verified multi-payment evidence before submission.
- [Timed demo script](docs/FULL-ORBIT-DEMO-SCRIPT.md)
- [User-test sheet](docs/FULL-ORBIT-USER-TEST.md)
- [Build log and scope notes](docs/FULL-ORBIT-BUILD-LOG.md)
- [Competitor review](docs/FULL-ORBIT-COMPETITIVE-ANALYSIS.md)

## Languages

- **English:** this README
- [Español](README.es.md)
