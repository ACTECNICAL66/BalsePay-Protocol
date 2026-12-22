# BalsePay Protocol

**Prepare, review, and send multi-recipient Stellar payments—with every signature under the user's control.** BalsePay is an open-source prototype for Stellar payments and payment requests, designed to be tried and verified on Testnet.

[Open the app](https://balsepay-protocol.vercel.app/) · [Demo](https://balsepay-protocol.vercel.app/#demo) · [Testnet guide](docs/TESTNET-GUIA.md) · [Full Orbit submission pack](docs/FULL-ORBIT-SUBMISSION.md) · [DoraHacks BUIDL draft](docs/FULL-ORBIT-DORAHACKS-DRAFT.md) · [Demo script](docs/FULL-ORBIT-DEMO-SCRIPT.md) · [Español](README.es.md)

> **Status and safety:** Start on Testnet. BalsePay does not request or store seed phrases/private keys; Freighter presents and signs transactions. This is not a production payment processor. The Soroban Vault is experimental, unaudited, not integrated into the app, and must not be used with real funds.

## The problem and the demo

Preparing several Stellar payments can mean repeatedly copying addresses and checking amounts. BalsePay brings multi-recipient payment preparation, review, wallet approval, and transaction lookup into one interface. Import a CSV/TSV or paste destination-and-amount rows for up to 100 recipients; the app validates the full list before replacing the form. A hash-only receipt link can query public Horizon and show the transaction plus its operations even when the viewer has no local receipt; this is read-only network evidence, not proof of business intent. Payment links and QR codes share a request; they do **not** move funds. The form can be explored without a connected wallet, but signing and submitting require Freighter.

The judge-facing walkthrough is: select Testnet in BalsePay and Freighter, connect a funded test account (the Testnet-only Faucet XLM shortcut opens Stellar Friendbot), prepare a small multi-recipient payment, review recipients/amounts/network/memo/fee, approve in Freighter, then inspect the resulting hash and operations on a Testnet explorer. Use test assets only. Check a transaction's hash before retrying an uncertain submission. The complete checklist is in the [Full Orbit brief](docs/FULL-ORBIT-SUBMISSION.md).

## Run locally

Requirements: Git, Node.js 22.12+ and npm. Freighter is only needed to connect a wallet.

```bash
git clone https://github.com/ACTECNICAL66/BalsePay-Protocol.git
cd BalsePay-Protocol/frontend
npm ci
npm run dev
```

Open the URL reported by Vite (normally `http://localhost:5173`). For an actual payment, select Testnet in both the app and wallet, use test accounts, and inspect the transaction before and after signing. See the [step-by-step Testnet guide](docs/TESTNET-GUIA.md). Never enter seed phrases, private keys, or secrets into the app or repository.

## Checks

From `frontend/`:

```bash
npm test
npm run build
```

From the repository root, run the read-only Testnet evidence verifier's unit tests:

```bash
node --test scripts/testnet/*.test.mjs
```

Unit tests and CI do not send transactions and do not prove on-chain behavior, security, or production readiness. The verifier tests use mocks.

## Evidence and honest scope

The [transaction log](docs/DEPLOYMENT_TXS.md) records operator-provided Testnet evidence and explicitly distinguishes it from independent verification. It includes a reported successful 1 XLM payment with a public hash and four additional operator-reported payments without individual hashes. These are not a judge-reproduced end-to-end test from this checkout. Do not present them as independently verified here, and do not use unrelated hashes as evidence.

The app is in development. Its Testnet API/checkout is a prototype and needs its own configuration; a static frontend does not run the backend. The Vault contract has tests and CI, but it is experimental, unaudited, and not integrated into the app. No claim of Mainnet readiness is made.

## Project map

- `frontend/` — React/TypeScript Stellar web app.
- `backend/` — prototype API and Testnet checkout.
- `contracts/vault/` — experimental Soroban Vault.
- `scripts/testnet/` — read-only transaction-evidence verifier and tests.
- `docs/FULL-ORBIT-SUBMISSION.md` — focused hackathon demo, readiness checklist, and score-oriented plan.
- `docs/TESTNET-GUIA.md`, `docs/DEPLOYMENT_TXS.md` — Testnet procedure and evidence scope.

## Languages

- [English README](README.md)
- [README en español](README.es.md)
