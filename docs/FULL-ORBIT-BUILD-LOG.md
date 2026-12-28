# Full Orbit build log and scope notes

**Purpose:** make repository work traceable without claiming prize, eligibility, independent audit, or production readiness. This log records the current branch delta; it is not proof that every change occurred within the official event window. DoraHacks rules and the organizer's date window remain authoritative.

## Baseline and reproducible range

- Branch base supplied for this working branch: `11fd818e5b89ad96c200c0a4a00a8804fa8122e9`.
- Inspect the exact current snapshot and commit list from any clean clone:

```sh
git rev-parse HEAD
git log --reverse --format='%h %cs %s' 11fd818e5b89ad96c200c0a4a00a8804fa8122e9..HEAD
```

The base already contains a substantial BalsePay app. Do not claim baseline features as newly built in this branch. Commit metadata helps trace changes but does not independently establish authorship, eligibility, or the exact time work was performed. Confirm the event window before attributing any item to Mixtape/Full Orbit.

## Main branch-delta themes

- **Payment and integration flow:** multi-recipient payment preparation/review, wallet approval, payment requests/QR, SEP-7 request parsing, SEP-53 signed community proposals, and public hash/receipt lookup. A current Testnet batch hash is documented as operator-provided historical evidence, not a new recording.
- **Soroban Vault:** contract code/tests, CI and experimental frontend integration for timelock/escrow; Testnet WASM upload and contract creation are documented. Deployment does not establish a live lifecycle, audit, or Mainnet readiness.
- **Evidence and safety:** read-only Testnet hash verification utilities with safety tests, explicit evidence provenance, no-secret environment examples, backup/recovery and webhook/idempotency runbook, Mainnet release gates, and a written demo fallback.
- **Submission handoff:** judge-oriented README/DoraHacks materials, demo storyboard, human-use hypothesis and three short defense answers; video remains illustrative until a continuous new wallet-to-explorer recording exists.

## Out of scope / not established

- Do not claim branch-base features as newly built in the event window without checking their original commits and official eligibility rules.
- Do not claim a new live wallet-to-chain demo, a functioning Vault lifecycle, independent audit, user/customer validation, production monitoring or Mainnet readiness.
- CI and automated tests establish the checks they run, not contract safety or live on-chain behavior.
- Local games and secondary prototype modules are not part of the judge-facing payment/Vault narrative.
