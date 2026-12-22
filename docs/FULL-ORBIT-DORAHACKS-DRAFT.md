# DoraHacks BUIDL draft — Stellar Hacks: Full Orbit

**Status: draft, not submitted.** Copy into the project's BUIDL only after the owner checks every field, verifies eligibility, adds a real multi-recipient Testnet transaction reference, and records the actual demo URL/video. Do not submit fabricated values or claim judging results.

## Project name

BalsePay Protocol

## Short description

BalsePay is an open-source Stellar payment interface for preparing and reviewing payments to multiple recipients in one transaction. The user approves the transaction in their wallet; afterward, a public hash lookup helps inspect the confirmed transaction and payment operations.

## Problem

Community organizers and small teams may need to send several payments while carefully checking addresses and amounts. Preparing each transfer separately makes the review process repetitive and creates opportunities for copy/paste mistakes.

## What we built

BalsePay supports preparing multi-recipient payments, including pasted or CSV/TSV recipient lists; reviewing payment details before wallet approval; and inspecting transaction status and operations through a read-only public receipt lookup by hash. Payment requests and QR codes share payment details but do not themselves transfer funds. Transaction signing remains with the user's wallet.

## What is distinctive

The project focuses on a clear end-to-end workflow—prepare a recipient batch, review it, authorize it in the wallet, and inspect the resulting on-chain operations. We do not claim that multi-recipient payments are novel by themselves, or that the product has achieved product-market fit.

## Target users

Stellar community organizers, small teams, and developers coordinating payments to multiple recipients. The current project is a prototype for Testnet and community/developer use, not a production payment processor.

## Stellar network evidence

**Required before submission:** add the exact hash for a real Testnet transaction created by the BalsePay multi-recipient flow, with at least two payment operations, and a public explorer URL. Verify that the hash resolves on Testnet, the transaction succeeded, and the operation destinations and amounts match the demo. The existing documented hashes are single-payment or API/script evidence, not proof of the multi-recipient web flow; do not substitute them.

- Network: Stellar Testnet
- Multi-recipient transaction hash: NOT YET ADDED
- Public explorer URL: NOT YET ADDED
- Number of payment operations: NOT YET VERIFIED
- Receipt URL tested in fresh browser: NOT YET VERIFIED

## Demo

Live app: https://balsepay-protocol.vercel.app/

Demo video: NOT YET RECORDED. Add a real video link only after recording; optional per the hackathon requirements. Follow [`FULL-ORBIT-DEMO-SCRIPT.md`](FULL-ORBIT-DEMO-SCRIPT.md). If the live wallet flow is unavailable, clearly label any walkthrough as UI-only and do not imply that it created a transaction.

## Run instructions

1. Install Git, Node.js 22.12+ and npm.
2. Clone `https://github.com/ACTECNICAL66/BalsePay-Protocol.git`.
3. Run `cd BalsePay-Protocol/frontend && npm ci && npm run dev`.
4. Open the Vite URL printed in the terminal.
5. For an on-chain demo, select Testnet in both BalsePay and Freighter, use test accounts only, prepare a small multi-recipient payment, inspect every recipient and amount, and approve only in Freighter. Never enter a seed phrase or private key into BalsePay.

## Current limitations and safety

This is a prototype, not a production payment processor. CI and unit tests do not send transactions or constitute an independent security audit. The Soroban Vault is experimental, unaudited, not integrated into the app, and is not part of this demo. No Mainnet-readiness claim is made. Testnet evidence does not validate the Vault or guarantee security.

## Source repository

https://github.com/ACTECNICAL66/BalsePay-Protocol

## Before clicking submit

- [ ] Confirm the live app URL loads and the public repository is accessible.
- [ ] Confirm the repository README and clean-clone instructions work.
- [ ] Add a real, independently checked Testnet multi-recipient hash and explorer link; verify at least two payment operations.
- [ ] Add the actual demo video URL if recorded; otherwise omit it (video is optional).
- [ ] Confirm which changes are eligible work from the official submission period; do not imply all existing project work was made during the hackathon.
- [ ] Read the current official rules and countdown; confirm age, residency, sanctions, and other eligibility personally.
- [ ] Review the final public BUIDL yourself and submit from the participant's DoraHacks account. Submission is not performed by this repository edit.
