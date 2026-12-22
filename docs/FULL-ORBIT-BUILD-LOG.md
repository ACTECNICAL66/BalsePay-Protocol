# Full Orbit build log and scope notes

**Purpose:** keep hackathon claims auditable. This file is a repository-history index, not a claim that every line in the current project was created during the competition or that DoraHacks will count any particular commit.

## Baseline and reproducible range

- Branch base: `11fd818` (`Pulido v2`, commit metadata date 2026-12-19).
- Current reviewed snapshot: `0161f27` (`ci: update node actions and align evidence review`, commit metadata date 2026-12-21).
- Branch delta at this snapshot: 38 commits, including a merge commit. Inspect the exact commit list with:

```bash
git log --reverse --format='%h %cs %s' 11fd818..0161f27
```

The branch base already contains a substantial BalsePay app. Do not claim baseline features as newly built in this branch. Commit metadata helps trace changes, but does not independently establish authorship, eligibility, or the exact time work was performed. Check DoraHacks' rules and the event window before describing any change as hackathon work.

## Main branch-delta themes (verify each item in the commit list above)

- **Payment and reviewer UX:** first-use/Testnet guide, payment form layout and landing refinements, receipt recheck, and visual polish.
- **Evidence and safe Testnet work:** operator-provided Testnet payment records, with provenance retained in [`DEPLOYMENT_TXS.md`](DEPLOYMENT_TXS.md); no evidence was fabricated.
- **Submission-specific improvements:** focused Full Orbit README/brief, competitor review, paste/CSV payment batches, browser-local game-points ranking, and hash-only public Horizon receipt lookup.
- **Contract engineering:** owner-scoped IDs, authorization/terminal-state/rollback tests, committed dependency lockfile, read-only CI permissions, Clippy and WASM checks.
- **Safety and scope:** Vault remains experimental/unaudited, Mainnet release remains gated, and direct Mainnet payments show an explicit real-asset warning.

## Do not claim

- That CI is a security audit, or that it proves production readiness.
- That local game points are a verified or global leaderboard.
- That every payment in the evidence log is independently rechecked by this environment.
- That a Testnet payment verifies the Vault contract.
- That a feature in the branch-base snapshot was created during the hackathon without checking its original history.
