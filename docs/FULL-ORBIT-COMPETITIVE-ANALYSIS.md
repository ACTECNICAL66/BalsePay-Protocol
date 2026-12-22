# Full Orbit competitor review — evidence-led adaptation

This is a desk review of public repositories and the supplied leaderboard screenshot, not an audit, live product test, or independent verification of on-chain activity. The screenshot's rank, points, commit counts, and “MAINNET” badges are competition UI claims, not transaction evidence.

## What the public projects appear to offer

| Project | Publicly documented product | What is useful to learn | What BalsePay should not copy blindly |
| --- | --- | --- | --- |
| [Safexy / stellar-rental-guarantee](https://github.com/Ber254/stellar-rental-guarantee) | Rental-guarantee escrow, roles per agreement, partial returns, extensions, reviewer walkthrough, explorer-linked transaction log. Its README reports a Mainnet launch on **2026-12-19**; its linked verification report also describes Testnet contracts and Testnet walkthroughs. We have not independently checked the reported Mainnet deployment. | The strongest reusable pattern is reviewer-first evidence: each lifecycle step, state change, and transaction link clearly documented. | Do not treat the screenshot badge or future-dated README statement as proof of Mainnet. Do not adopt a rental escrow, fees, or custody implications into BalsePay's payment flow without a distinct product need, threat model, tests, and review. No Safexy code is copied.
| [Brújula / agentbrujula](https://github.com/brujulalatam/agentbrujula) | Agent marketplace with task booking, delivery review, protected payments, and a local simulation. The public v1.0.0 README says the release's Soroban contracts are on Testnet and explicitly does not announce a Mainnet deployment. | A clearly labeled simulation is a good judge-onboarding path; task evidence and explicit buyer review can make escrow state transitions understandable. | Do not call a simulation a real transaction. An agent marketplace and dispute workflow are outside BalsePay's current payment product. No Brújula code is copied.
| [Cosmos Pay Developer Platform](https://github.com/CosmosPay/CosmosPay-Developer-Platform) | Developer dashboard, organizations, scoped API keys, hosted checkout, payment intents, webhooks, analytics, and multi-network support as described in its README. | Treat hosted checkout and API integration as a later merchant-product direction; first make BalsePay's single Stellar/Testnet flow reproducible. | Replicating its auth, API-key, multi-chain, or webhook surface would greatly expand BalsePay's attack surface and judging scope. No Cosmos Pay code is copied.

Sources reviewed: repository READMEs and (for Safexy) the public `MD/VERIFICATION.md` path. These are project-authored claims. We did not run the competitors, validate their deployment state independently, or reproduce their transactions.

## Lessons from earlier Stellar competitions

This supplementary review looks at public DoraHacks winner pages from earlier Stellar competitions. These pages describe projects and judging outcomes; we have not independently audited their code, operations, or on-chain claims. The useful lesson is product and presentation patterns—not copying their code or assuming their claims are verified.

| Past project / result | Publicly described strength | Transferable lesson for BalsePay |
| --- | --- | --- |
| [Cards402.com — 1st, Agents on Stellar](https://dorahacks.io/build/42819) | Specific promise: agent-funded Visa cards; human approval thresholds, spending limits, kill switch, and audit log are described as product controls. The page links a GitHub repo, live site, and demo video. | Make a concrete risk-reduction feature visible in the payment journey. For BalsePay, start with pre-sign batch guardrails and a crisp reviewed payment demo—not agent cards or custody. |
| [CleverCon — 2nd, Agents on Stellar](https://dorahacks.io/build/42656) | Focused agent marketplace story with Soroban escrow/budgets and a video. Its page makes strong Testnet/security claims; this review does not verify them. | A distinctive technical mechanism can strengthen innovation when it directly powers the workflow. Do not transplant an unaudited Vault into BalsePay just to sound more technical. |
| [TollPay — 5th, Agents on Stellar](https://dorahacks.io/build/42585) | A narrow developer product: drop-in paid MCP calls, code snippet, architecture, tests, live site, and links to claimed on-chain proof. | Reduce reviewer effort: show a short runnable example, exact architecture, tests, live demo, and a verifiable transaction for the feature actually being pitched. |
| [Soroban to MCP Server + Policy Signers Playground — winner, Build Better on Stellar](https://dorahacks.io/hackathon/build-on-stellar/winner) | A tool with a clear “prompt to contract interaction” concept was named among winners; the event's report lists results by category. | Explain one memorable user task and demonstrate it end to end. A long feature inventory is less legible than one working path. |
| [Stellar LATAM Hackathon winners](https://dorahacks.io/hackathon/stellar-latam) | The public winner listing includes RocketPay, described as generating payment links/QR and verifying Stellar transactions in WhatsApp. | Payment links and QR are not differentiators by themselves in this ecosystem. BalsePay should emphasize batch review, wallet-controlled approval, and operation-by-operation reconciliation. |

Sources: public project pages and winner listings linked in the table. Example results and descriptions are taken from DoraHacks pages; winner status is not an endorsement or a security finding. No competitor code was copied.

## What we should implement next

### P1 — batch pre-sign safety review (best fit)

**Implemented in this branch:** repeated destination addresses are now highlighted with their row numbers, and the user must explicitly acknowledge them before proceeding. Rows are not silently merged or removed; duplicates can be intentional. Detection is case-insensitive and whitespace-trimmed, and the acknowledgement is tied to the current duplicate-row fingerprint.

Further review improvements to consider:

- Show recipient count, asset, exact aggregate amount, per-recipient amounts, and a visible “fees excluded” label. For percentage mode, show the resolved amount per address, including deterministic rounding.
- Show recipient count, asset, exact aggregate amount, per-recipient amounts, and a visible “fees excluded” label. For percentage mode, show the resolved amount per address, including deterministic rounding.
- Recheck the selected network against Freighter immediately before requesting a signature, and keep the Testnet/Mainnet distinction prominent.
- Add tests for the warning/acknowledgement and for unchanged amounts/recipient order. The signer must still show the final transaction; the UI warning is not an on-chain spending policy.

Why: this adapts the guardrail and reviewer-centric patterns visible in successful entries to BalsePay's existing multi-payment product, without claiming custody, contract enforcement, or novelty for batch payments alone. Keep Testnet-only for demo and do not add a Mainnet deployment.

### P1 — reproducible batch evidence

For the actual demo transaction, record the exact hash and have a second reviewer compare each Horizon payment operation against the intended recipient list. Attach a short screen recording showing import → review → Freighter → explorer → public receipt. Keep the current evidence log's provenance distinction. This is critical because existing logged hashes are single-payment/API evidence, not proof of the web batch flow.

### P2 — developer onboarding, only after the core flow

Add a small copyable CSV example and a concise integration/API example only if the checkout/API is actually reproducible from a clean clone. Document required env vars without secrets and include an error/retry example. Do not build API keys, teams, webhooks, or a merchant platform prematurely; those features expand the attack surface and distract from the submitted use case.

### Explicitly defer

- Soroban escrow or spending budgets in the payment path: the Vault is experimental, unaudited, and not integrated. Do not call software-side UI limits “enforced on-chain.”
- AI agents signing or spending funds: incompatible with the current user-controlled signing promise and outside the demo's validated scope.
- Mainnet as a competition shortcut: no real-fund operation; Testnet is sufficient for the stated submission requirements.
- Broad product-market-fit claims: collect consent-based user sessions first; never invent interviews or adoption metrics.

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
