# Full Orbit demo script — target 2:30

**Purpose:** demonstrate one complete, judge-verifiable BalsePay task. Use the live app with Testnet only. This is a run sheet, not evidence that a future recording or transaction has already happened. The interactive landing-page walkthrough is clearly marked as a local simulation and must never be presented as Testnet activity.

## Preflight (before recording)

- Start from a clean browser profile; use a dedicated Testnet account and Freighter set to Testnet.
- Confirm the account is funded with test XLM. Never put a seed phrase, secret key, recovery phrase, private browser data, or real balance in the recording.
- Prepare a small recipient list you control, containing at least two valid Testnet destination accounts and small XLM amounts. Check the list separately before pasting.
- Test the app's paste/import flow, wallet network match, confirmation screen, Horizon lookup, and hash-only receipt in a private browser window. For an issued-asset demonstration, verify each recipient has the exact issuer trustline and show the read-only preflight; if not every destination is ready, do not sign that batch.
- Keep a plain text backup of the confirmed transaction hash. If anything is uncertain, stop and query the hash before retrying.
- Save the intended `source`, `asset`, and exact payment rows in a private local JSON plan; after the live run, use `node scripts/testnet/verify.mjs batch HASH /path/to/plan.json` to compare the successful Horizon operations with the batch. Do not commit the plan or use made-up hashes.
- Do not use simulated activity as on-chain proof. If the wallet or network is unavailable, label the recording as a UI walkthrough and do not claim a live transaction.

## Timed walkthrough

| Time | On screen / narration |
| --- | --- |
| 0:00–0:20 | **Problem and audience.** “A community organizer or small team sending several Stellar payments has to check every address and amount. BalsePay lets them prepare one reviewed batch while keeping signing in their wallet.” Avoid claims of market validation unless user sessions have been completed and documented. |
| 0:20–0:45 | Open BalsePay, explicitly show **Testnet**, and connect Freighter configured for Testnet. State that test XLM has no real monetary value. |
| 0:45–1:10 | Paste the prepared `destination,amount` rows in Pago al Toque. Show row count and validated recipients. For a classic issued asset, run the trustline preflight and show the exact ready/missing/unavailable result; do not sign unless all recipients are ready. Correct any mistake before proceeding; no signing happens during import or preflight. |
| 1:10–1:35 | Review each destination, amount, asset, network, memo, and fee notice. Explain that this is one Stellar transaction with multiple payment operations and that the user must independently inspect Freighter's prompt. |
| 1:35–1:55 | Approve in Freighter. Show a successful result only after it is confirmed. Copy the exact hash from the app and open it in Stellar Expert Testnet. |
| 1:55–2:15 | Show the transaction's network, success, ledger, and each payment operation in the explorer. Confirm that amounts and destinations match the prepared list. Do not show hashes from unrelated activity. |
| 2:15–2:30 | Download the batch CSV from Actividad reciente. Point out that fee and chain time are included only if Horizon returned them, and recipient statuses mirror the transaction's atomic outcome. End with: “A request/QR is not a payment; a chain record proves operations, not the commercial reason for them.” |

Optional closing card (not counted in the live flow): show passing Frontend, Testnet API, and Vault CI, and note that automated tests do not send transactions or audit the Vault.

## Evidence to record after the run

Fill this from the actual run; do not leave invented values or placeholders in the submission:

- Date/time (UTC):
- Network: Stellar Testnet
- Exact transaction hash:
- Explorer URL:
- Number and type of operations:
- Expected versus observed destinations/amounts:
- Horizon success and ledger:
- Receipt opened in a fresh/private browser: yes/no
- Provenance: operator-run; independently rechecked by whom and when:
- Anything mocked, skipped, or failed:

A successful payment is evidence for that payment flow only. It does not establish security, production readiness, Mainnet deployment, or Vault behavior.
