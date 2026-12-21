# BalsePay Protocol

**Prepare, review, and send multi-recipient Stellar payments—with every signature under the user's control.** BalsePay is an open-source prototype for Stellar payments and payment requests, designed to be tried and verified on Testnet.

> **For judges and contributors:** start with [run and test instructions](#run-locally) and the [Stellar Hacks: Full Orbit submission brief](docs/FULL-ORBIT-SUBMISSION.md). The main demo is a Freighter-authorized Testnet multi-payment, not the experimental Vault contract.

[🌐 Open BalsePay](https://balsepay-protocol.vercel.app/) · [▶ Demo](https://balsepay-protocol.vercel.app/#demo) · [📖 Testnet guide](docs/TESTNET-GUIA.md) · [🏁 Full Orbit brief](docs/FULL-ORBIT-SUBMISSION.md) · [🇪🇸 Leer en español](README.es.md)

> **Important:** start on **Testnet**. Mainnet uses real assets. BalsePay never requests or stores seed phrases or private keys; Freighter presents transactions and requests signatures. The Soroban vault contract is experimental, unaudited, not integrated into the app, and must not be used with real funds.

## What BalsePay does

- **One-tap payments:** prepare a single Stellar transaction for multiple recipients, using fixed amounts or percentage splits. Review the transaction before Freighter asks for approval.
- **Payment requests:** create shareable links and QR codes. A request does **not** transfer funds; the payer must review and sign with their wallet.
- **Wallet and network:** connect Freighter, verify its network, and inspect balances.
- **Receipts and activity:** review locally stored receipts, open hashes in Stellar Expert, and query Horizon/RPC. A local record alone is not proof of confirmation.
- **Market:** explore assets, candle charts, and Stellar SDEX trading on Testnet. The XLM/USDC Testnet interface supports market path payments and limit offers. Testnet trading only; prices and market data are informational and are not investment advice or an offer.
- **Local assistant and Developer Hub:** prepare drafts, inspect SEP-7 requests, manage local aliases, and try developer utilities. The assistant cannot access private keys, sign, or submit transactions.
- **Games and rewards:** browser-local demo points only. They are not on-chain rewards and have no monetary value.

The landing page is available in Spanish and English. Most of the application, checkout, and documentation remain primarily in Spanish.

## Demo and screenshots

The web demo includes a narrated walkthrough, captions, and transcript. It demonstrates the interface and does **not** by itself represent a real transaction.

![BalsePay landing page](docs/capturas/portada.webp)

![BalsePay account panel with wallet disconnected](docs/capturas/panel.webp)

The panel screenshot shows a disconnected wallet. Live balances require connecting Freighter. Screenshots illustrate the interface; they do not prove a payment was confirmed.

## Run locally

Requirements: Git, Node.js **22.12 or newer**, and npm. Freighter is optional unless you want to connect a wallet.

```bash
git clone https://github.com/ACTECNICAL66/BalsePay-Protocol.git
cd BalsePay-Protocol/frontend
npm ci
npm run dev
```

Open the Vite URL (usually `http://localhost:5173`). To stop the server, press `Ctrl+C`.

## Testnet safety

1. Select **Testnet** in both BalsePay and Freighter.
2. Connect a funded test account and use a valid destination.
3. Review network, asset, amount, destination, memo, and fee before approving in Freighter.
4. Save the transaction hash and check it in the explorer. If a result is pending or communication fails, check the hash before retrying.

Automated tests do not replace a manual test with Testnet accounts. Never paste private keys, seed phrases, or secrets into the app, repository, or an issue.

## Tests and production build

Run from `frontend/`:

```bash
npm test
npm run test:coverage
npm run build
npm run preview
```

From the repository root, the read-only Testnet evidence verifier tests are:

```bash
node --test scripts/testnet/*.test.mjs
```

These tests use mocks; they do not submit transactions or prove on-chain activity.

## Architecture and limitations

BalsePay prepares a transaction, Freighter requests approval and signs it, and the app submits the signed transaction to Horizon and checks the result. A local status or notification is not a substitute for checking the network hash. Links and QR codes are requests, not transfers.

- This is a work in progress. Start on Testnet and inspect every operation in Freighter.
- The checkout API is a Testnet prototype with separate backend configuration and is not production-ready. See [Testnet API](docs/API-TESTNET.md), [security and pilot plan](docs/PLAN-SEGURIDAD-Y-PILOTO.md), and [Testnet rehearsal](docs/DEMO-TESTNET-REAL.md).
- The Soroban vault contract is experimental, unaudited, and not integrated into the app. See [vault documentation](contracts/vault/README.md).
- The repository records operator-provided evidence of a successful 1 XLM Stellar Testnet payment in [transaction records](docs/DEPLOYMENT_TXS.md). This is not an audit or evidence of Mainnet readiness.
- The app can connect to Mainnet; this does not mean the project is audited or suitable for custody of funds.

## Repository layout

| Path | Contents |
| --- | --- |
| `frontend/` | React/TypeScript app, landing page, payments, checkout, and demo. |
| `frontend/src/config/` | Stellar networks, endpoints, and passphrases. |
| `frontend/src/lib/` | Wallet, validation, payments, requests, and utilities. |
| `backend/` | Testnet checkout prototype API and services. |
| `contracts/vault/` | Experimental Soroban vault contract and tests. |
| `docs/` | Guides, security notes, and project documentation. |

## Contributing

Review the safety limitations above, run the frontend tests and build, and avoid committing secrets or generated build output. Report issues with reproducible steps and never include wallet secrets.
