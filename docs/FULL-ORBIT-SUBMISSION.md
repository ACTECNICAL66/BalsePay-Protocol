# Stellar Hacks: Full Orbit — submission brief

**Status:** preparation draft. Update only with work and evidence produced during the hackathon. Do not claim a prize, judging result, independent verification, or production readiness.

> **Testnet prototype with passing automated tests and documented historical on-chain evidence; Mainnet remains blocked pending independent audit, operational controls, and full end-to-end validation.** Automated tests do not prove live timelock/escrow execution or a fresh wallet-to-explorer run.

## One-line pitch

**BalsePay batches payments to multiple Stellar recipients into one atomic transaction: prepare and review the list, approve once in the user's wallet, then verify the on-chain operations by hash.**

## Who it is for

Stellar users, community organizers, and small teams that need to split or send payments to multiple recipients without manually composing each transfer. The current prototype is most appropriate for developers and Testnet users; it is not a commercial payment processor.

## The demo judges should verify

1. Clone the public repository and follow the root README's local setup.
2. Start the frontend, select **Testnet**, and connect Freighter configured for Testnet.
3. Prepare a small multi-recipient payment with test assets; review recipient addresses, amounts, memo, network, and fee.
4. Approve only in Freighter. Show the resulting transaction hash and inspect its status and operations in a Testnet explorer. Open the hash-only receipt URL in a fresh/private browser to show the read-only public lookup works without local history.
5. Explain that a payment request/QR is not itself a payment. Horizon confirms network data and operations; it does not establish the commercial purpose of a transaction or make local history independently trustworthy.

Use only test accounts and test assets. If a live wallet is unavailable, present a clearly labeled UI walkthrough instead; never portray mock data as an on-chain transaction. Check the transaction hash before any retry if the result is uncertain.

## What is implemented / what is not

- Implemented in the repository: Stellar web app, Freighter payment flow, multi-recipient payment preparation and paste/CSV import, payment requests/QR, optional browser-side preflight rules for batch/per-recipient/daily amounts and destination allowlists, browser-local game-points ranking, and an optional hash-only public Horizon receipt/operations lookup. The payment rules are stored in localStorage, the daily tally uses recent local receipts, users can change them, and they are not protocol-enforced limits or a secure agent wallet. Automated tests cover these helpers and UI surfaces; they do not send transactions.
- Testnet payment evidence: the operator supplied a successful three-payment transaction with two distinct destination accounts (10 and 2 XLM to one destination; 5 XLM to another); Stellar Expert shows Successful in ledger `6459921`. A separate multi-operation attempt failed and is not counted as settled evidence. The operator confirms the explorer timestamp shown for the successful batch is correct. Details and scope are recorded in the [transaction evidence log](DEPLOYMENT_TXS.md).
- Vault deployment: Contract ID `CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F` is visible on Stellar Expert Testnet. WASM upload and contract-creation transactions are linked in the evidence log. This proves deployment only, not a successful timelock/escrow lifecycle.
- Not established: a judge-reproduced clean-clone wallet-to-chain run, independent security audit, production operation, or a live Vault deposit/withdrawal/escrow lifecycle. Soroban flows remain experimental and unaudited; do not use real funds.

## Why this is useful / what is distinctive

The product combines a wallet-controlled, review-before-signing multi-payment flow with shareable payment requests and clear transaction verification in a lightweight Stellar-focused interface. The differentiator to validate is the end-to-end clarity for small teams and Spanish-speaking users—not a claim that multi-payment itself is new or unique. The project must show this value in the demo rather than relying on feature count. Use the timed [demo script](FULL-ORBIT-DEMO-SCRIPT.md) and record actual, anonymous observations with the [user-test sheet](FULL-ORBIT-USER-TEST.md).

## Submission checklist

- [ ] Public repository contains complete source and an honest README.
- [ ] Follow README instructions from a clean clone; record the exact Node version and command used.
- [ ] Run automated tests and production build; report actual outcomes and date.
- [ ] Complete the live Testnet walkthrough with a test wallet; record each relevant transaction hash and confirm network, success, and operation details in a public explorer.
- [ ] Label which evidence was operator-provided versus independently rechecked; do not reuse unrelated transactions.
- [ ] Use the [`build log`](FULL-ORBIT-BUILD-LOG.md) to distinguish branch changes from the base snapshot; have maintainers confirm which changes were performed during the official event window. Only eligible hackathon-period work is scored.
- [ ] Provide an optional short demo video using the [timed run sheet](FULL-ORBIT-DEMO-SCRIPT.md), with any simulated portions explicitly labeled.
- [ ] If claiming market validation, complete and summarize real sessions using the [user-test sheet](FULL-ORBIT-USER-TEST.md); otherwise state that validation is still pending.
- [ ] Recheck submission dates, official rules, and eligibility on DoraHacks before submitting.

## Score-oriented work plan

| Judging area | Current risk | Best evidence to add |
| --- | --- | --- |
| Working product (30) | A build and unit tests do not prove a judge can complete the wallet-to-chain flow. | Reproducible clean-clone instructions and a fresh, verifiable Testnet multi-payment. |
| Innovation (25) | A long feature list obscures the core idea; multi-send is not claimed as novel. | Focused demo showing why reviewed multi-recipient payments plus shareable requests improve the target user's task. |
| Market fit (25) | Target users and need have not been validated with user research. | A few observed Testnet usability sessions and concrete findings, with consent and no sensitive data. |
| Code quality (20) | Automated checks are useful but do not establish security or production readiness. | Keep CI green, document architecture and limitations, test failure/retry behavior, and avoid unsupported security claims. |

## Submission copy (draft)

BalsePay is an open-source Stellar payment interface for preparing multi-recipient payments and shareable payment requests. It keeps transaction approval in the user's wallet, presents a review step before signing, and helps users inspect transaction outcomes on Stellar Testnet. The project is a prototype for Testnet and community/developer use; it is not a production processor. Its Soroban Vault is experimental, unaudited, and not part of the payment demo. See the repository README for setup and the evidence log for the exact scope of reported Testnet activity.
