# Mainnet readiness — BalsePay Vault

**Status: NOT READY. Do not deploy this contract to Mainnet or deposit real assets.** This checklist is an engineering preparation document, not an audit, approval, deployment record, or guarantee that Mainnet use will be safe.

This document is intentionally compatible with the project constraint to validate on Testnet only. It does not ask an operator to connect a Mainnet wallet, spend real XLM, publish a contract ID, or create transaction hashes. Mainnet evidence fields must remain blank until the project and its operators explicitly approve a later release after independent review.

## Estado verificado en Testnet

- El Vault tiene un despliegue Testnet documentado con Contract ID, upload del WASM y creación del contrato en [`docs/DEPLOYMENT_TXS.md`](../../docs/DEPLOYMENT_TXS.md).
- El workflow de CI registrado arriba pasó `cargo test --locked`, Clippy y build WASM para el commit indicado.
- Estas evidencias no equivalen a una auditoría ni demuestran un ciclo funcional de depósito/retiro timelock o escrow en red.

## Pendiente antes de Mainnet

- Auditoría o revisión de seguridad independiente del commit exacto que se pretenda desplegar.
- Ciclo completo de integración en Testnet, incluyendo fallos, reintentos, TTL, expiración y restauración, con evidencia revisada.
- Límites operativos, monitoreo y alertas, responsable/costos de mantenimiento TTL, respuesta a incidentes y contingencia/recuperación.
- Aprobación explícita de lanzamiento y verificación independiente de artefacto y transacciones.

**No está listo para Mainnet.** Los puntos pendientes son bloqueos y no deben describirse como trabajo completado.

## Current implementation and known gaps

The Rust contract in `src/lib.rs` contains timelock methods (`deposit_timelock`, `withdraw`, `get_vault`, `keep_alive`) and escrow methods (`create_escrow`, `release_escrow`, `refund_escrow`, `get_escrow`, `keep_alive_escrow`). It handles Soroban token contracts; it does not accept native XLM through these methods and does not convert classic USDC into a Soroban token. Escrow is buyer-controlled: the buyer can release or refund after its deadline; there is no dispute resolution.

**Current verified engineering status:** the Vault CI run [50711554029](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/50711554029) for commit `bb576d9` passed `cargo test --locked`, Clippy, and the Soroban WASM build using Rust 1.92.0 and Stellar CLI 30.0.1. `Cargo.lock` is committed and required by CI. The automated tests cover several authorization, owner-scoped ID, escrow final-state, and transfer rollback cases. These are meaningful checks, but they do not prove the contract safe.

The operator-confirmed Vault Testnet deployment is recorded in `docs/DEPLOYMENT_TXS.md`; the upload and contract-creation transactions are visible in Stellar Expert. This proves deployment, not end-to-end lifecycle behavior. The client integration exists, but there is no demonstrated deposit/withdrawal/escrow lifecycle, independent audit, TTL/archive restoration test, or malicious-token coverage. Those remain blockers, not optional polish.

## Required gates before any Mainnet consideration

All gates below require evidence reviewed by maintainers. A checkbox in a local UI is not evidence.

1. **Freeze scope and threat model**
   - Decide whether timelock, escrow, or both are in scope. Do not conflate their authorization and refund semantics.
   - Document asset/token assumptions, adversaries, trust boundaries, failure recovery, upgradeability/immutability, and risks to depositor, beneficiary, buyer, and seller.
   - Remove unsupported claims such as “protected”, “safe”, or “production ready” unless independently substantiated.
2. **Reproducible toolchain and artifacts**
   - Pin the Rust toolchain, Stellar CLI, SDK, and all transitive dependencies; generate and review `Cargo.lock`.
   - Build with the supported Stellar CLI workflow. Record source commit, compiler versions, WASM SHA-256, and reproducible-build comparison.
   - Keep secrets and signing keys out of source, CI logs, browser bundles, and chat.
3. **Contract verification**
   - Expand unit/property/fuzz tests for every authorization boundary, invalid amount/time, duplicate IDs, terminal states, token transfer failures, and rollback behavior.
   - Cover TTL expiry, archival, restoration, instance/code expiration, long timelocks, and relayer-paid keep-alive under realistic ledger limits.
   - Test malicious or non-conforming token contracts and reentrant/cross-contract behavior in the supported Soroban model.
   - Obtain an independent Soroban security review/audit. Track and resolve findings; publish the exact audited commit and scope. Do not imply the audit covers later changes.
4. **Testnet integration (no Mainnet funds)**
   - Deploy only to Testnet after the previous gates are reviewed. Verify the deployed WASM hash against the reviewed artifact.
   - Exercise the complete frontend flow with test accounts and a known test token: create, read, successful resolution, failure, retry/recovery, TTL extension, and archive/restore scenarios.
   - Verify wallet prompts, simulation, resource limits, fees, transaction status, and UI handling of ambiguous submissions. Never claim a test passed without recorded evidence.
5. **Operational and legal readiness**
   - Establish monitoring/alerting and a funded, access-controlled TTL maintenance process; document who pays rent and what happens if maintenance stops.
   - Define support, incident response, communications, jurisdictional/legal review, and a clear user warning that smart-contract transactions are irreversible.
   - Decide whether a contract upgrade path exists. If immutable, document that a defect cannot be patched in place; if upgradeable, review the admin/key governance as part of the threat model.
6. **Explicit release approval**
   - Require independent reviewer sign-off, maintainer approval, and a separate go/no-go decision. A Mainnet release must be a separate action; this repository workflow does not authorize deployment.
   - Only after approval may an operator choose a token and make a controlled, minimal-value deployment/invocation. The operator must independently verify every transaction in a public explorer.

## Mapping to the external “Mainnet mission” form

The requested contract and five invocation fields need public Mainnet contract/transaction URLs. **BalsePay has no verified Mainnet contract or invocation URLs to provide.** Do not put Testnet URLs or this checklist into those fields as if they were Mainnet evidence. The README field can link to this document for an honest status explanation, but that will not satisfy the mission's deployment requirement.

No wallet connection, contract deployment, invocation, or Mainnet transaction is performed by this checklist or by the BalsePay mission page.
