# Full Orbit competitor review — evidence-led adaptation

This is a desk review of public repositories and the supplied leaderboard screenshot, not an audit, live product test, or independent verification of on-chain activity. The screenshot's rank, points, commit counts, and “MAINNET” badges are competition UI claims, not transaction evidence.

## What the public projects appear to offer

| Project | Publicly documented product | What is useful to learn | What BalsePay should not copy blindly |
| --- | --- | --- | --- |
| [Safexy / stellar-rental-guarantee](https://github.com/Ber254/stellar-rental-guarantee) | Rental-guarantee escrow, roles per agreement, partial returns, extensions, reviewer walkthrough, explorer-linked transaction log. Its README reports a Mainnet launch on **2026-12-19**; its linked verification report also describes Testnet contracts and Testnet walkthroughs. We have not independently checked the reported Mainnet deployment. | The strongest reusable pattern is reviewer-first evidence: each lifecycle step, state change, and transaction link clearly documented. | Do not treat the screenshot badge or future-dated README statement as proof of Mainnet. Do not adopt a rental escrow, fees, or custody implications into BalsePay's payment flow without a distinct product need, threat model, tests, and review. No Safexy code is copied.
| [Brújula / agentbrujula](https://github.com/brujulalatam/agentbrujula) | Agent marketplace with task booking, delivery review, protected payments, and a local simulation. The public v1.0.0 README says the release's Soroban contracts are on Testnet and explicitly does not announce a Mainnet deployment. | A clearly labeled simulation is a good judge-onboarding path; task evidence and explicit buyer review can make escrow state transitions understandable. | Do not call a simulation a real transaction. An agent marketplace and dispute workflow are outside BalsePay's current payment product. No Brújula code is copied.
| [Cosmos Pay Developer Platform](https://github.com/CosmosPay/CosmosPay-Developer-Platform) | Developer dashboard, organizations, scoped API keys, hosted checkout, payment intents, webhooks, analytics, and multi-network support as described in its README. | Treat hosted checkout and API integration as a later merchant-product direction; first make BalsePay's single Stellar/Testnet flow reproducible. | Replicating its auth, API-key, multi-chain, or webhook surface would greatly expand BalsePay's attack surface and judging scope. No Cosmos Pay code is copied.

Sources reviewed: repository READMEs and (for Safexy) the public `MD/VERIFICATION.md` path. These are project-authored claims. We did not run the competitors, validate their deployment state independently, or reproduce their transactions.

## What the screenshot does and does not tell us

The image shows BalsePay ranked first at 420 points, Safexy second at 420, Brújula third at 385, and visible “MAINNET + MISIONES + GOLDEN TICKET” badges on some cards. It is a useful snapshot of the competition's score system, not proof that those projects' Mainnet deployments are live, safe, or eligible. Safexy's README reports a Mainnet launch while its verification report presents Testnet evidence; Brújula's README says its listed contracts are Testnet-only. Ask the competition organizers or verify exact contract IDs and transactions before repeating a deployment claim.

The screenshot is also not a source of BalsePay's Testnet hashes. Use only exact hashes already present in [the transaction evidence log](DEPLOYMENT_TXS.md), and preserve the report's stated provenance. Do not manufacture links by replacing a placeholder with an unknown hash.

## Recommended direction for BalsePay

1. **Win on verifiability, not a Mainnet badge.** Keep payments Testnet-first. Give judges one short route from clean clone to a wallet-reviewed transaction and an explorer page. Maintain a table of hash, network, operation, outcome, source/provenance, and what it proves.
2. **Adopt reviewer-centered evidence patterns.** Borrow the idea of a concise lifecycle walkthrough and per-step transaction links, not competitor contract code or product claims. BalsePay's local receipt is not enough; only add a transaction to the evidence log after checking its exact hash and operation.
3. **Keep the interface accessible without a wallet, but label limits.** Judges may inspect recipient import and fee/total preview before connecting a wallet. Freighter remains necessary to sign and submit. Do not imply an unsigned preview is a valid or signed XDR.
4. **Use existing differentiators narrowly.** BalsePay already has multi-recipient payment preparation, CSV import, pasted-list validation, a local assistant/SEP-7 utilities, and a Testnet Friendbot shortcut. Demonstrate these around the core user task; do not claim the assistant signs, transmits, or guarantees transaction outcomes.
5. **Treat Mainnet as a gated future release, not a hackathon feature.** The Soroban Vault is experimental, unaudited, and not integrated. Mainnet stays disabled for the Vault until threat modeling, independent audit and remediation, verified Testnet lifecycle testing, operational controls, and explicit release approval are complete. Do not use real funds to chase points.
6. **Do not build a fake global game leaderboard.** BalsePay's ranking is local, browser-editable demonstration data. A shared identity-linked leaderboard would require a trusted backend and anti-abuse design; it is not on-chain proof and should not be implied by local scores.

## Prioritized actions

| Priority | Action | Acceptance evidence |
| --- | --- | --- |
| P0 | Package the operator-confirmed successful Testnet run for a judge to reproduce; attach only the exact hashes already recorded and distinguish the verified payment flow from the un-deployed Vault. | Public explorer shows Testnet network, successful transaction, expected operations, and matching destination/amount; the provenance note remains explicit. |
| P0 | Keep root README accurate and bilingual; use `README.md` (English) and `README.es.md` (Spanish). | All internal links resolve; clean-clone commands work without hidden env files. |
| P1 | Prepare a short demo with pasted recipient list, full validation, review screen, Freighter approval, and explorer confirmation. | The recording distinguishes real on-chain steps from any UI simulation. |
| P1 | Keep on-chain evidence provenance explicit and retain the read-only verifier tests. | CI green and evidence log links to the exact hash; tests are not described as transactions. |
| P2 | Collect small usability observations from target users (community organizers, group expense coordinators, or small teams). | Consent-respecting notes show a real need; do not claim market validation without results. |
| Later | Reassess merchant features (hosted checkout, roles, APIs) only after core Stellar flow and security boundaries are validated. | Separate threat model, architecture, tests, and operational owner before implementation. |
