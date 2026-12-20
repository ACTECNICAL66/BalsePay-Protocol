# BalsePay — contrato experimental de bóveda

**Preparación Mainnet (no autorización para desplegar):** consultá el [checklist de preparación](MAINNET-READINESS.md). El estado sigue siendo **NO LISTO**.

> **No desplegar ni depositar fondos.** Este contrato es experimental y no está auditado. Las pruebas de contrato y la compilación WASM pasaron en [GitHub Actions](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/49284716369), pero aún faltan pruebas de seguridad e integración. Hay un cliente web Soroban experimental detrás de variables de entorno; no hay validación de extremo a extremo ni despliegue Testnet verificado.

## Diseño

El contrato gestiona múltiples depósitos de tokens Soroban. Cada registro se identifica por `(depositor, nonce)`; cada depositante elige un `u64` que no haya utilizado antes. No hay inicializador, administrador, rescate, cancelación, renovación automática ni índice global. Esto evita introducir un administrador privilegiado o un contador global que deba mantenerse vivo indefinidamente.

- `deposit_timelock(depositor, beneficiary, token_address, nonce, amount, unlock_timestamp)`: requiere autorización del depositante, valida monto positivo y fecha futura y transfiere el token al contrato. `amount` está expresado en las unidades mínimas de **ese** token. `unlock_timestamp` usa segundos Unix del ledger.
- `withdraw(depositor, nonce)`: requiere autorización del beneficiario registrado y permite retirar desde el instante exacto de desbloqueo. No se puede retirar dos veces ni reutilizar un nonce.
- `get_vault(depositor, nonce)`: consulta pública sin modificar el estado.
- `keep_alive(depositor, nonce)`: cualquier cuenta puede pagar por extender el TTL de un registro vivo y la instancia/código del contrato.
- `create_escrow(buyer, seller, token_address, id, amount, deadline)`: requiere autorización del comprador y transfiere un token Soroban SEP-41 al contrato. El registro se identifica por `(buyer, id)`; la fecha límite debe estar en el futuro.
- `release_escrow(buyer, id)`: requiere autorización del comprador y transfiere al vendedor si el escrow sigue pendiente.
- `refund_escrow(buyer, id)`: requiere autorización del comprador y devuelve el token al comprador desde la fecha límite inclusive si sigue pendiente.
- `get_escrow(buyer, id)`: consulta el estado sin modificarlo.
- `keep_alive_escrow(buyer, id)`: cualquier cuenta puede pagar por renovar el TTL de un escrow pendiente; no cambia el deadline ni autoriza su resolución.

La API de escrow es código experimental sin compilación/test ejecutado en este entorno y sin integración frontend o despliegue verificado. No usar hasta que cargo test, build WASM, revisión de seguridad y pruebas Testnet pasen. El escrow es para tokens SEP-41/Soroban; no acepta XLM nativo por esta interfaz ni convierte el activo clásico USDC Testnet en SAC. Una vez que release o refund se confirma, el estado es terminal; no hay disputa/arbitraje, cancelación unilateral ni resolución de desacuerdos. El comprador es el único que puede autorizar la liberación o el reembolso.

Solo se deben considerar tokens que sigan el estándar y se hayan evaluado: un contrato de token arbitrario puede ejecutar lógica inesperada. Las operaciones de token fallidas deben revertir la invocación completa; las pruebas existentes lo contemplan, pero no sustituyen una evaluación de tokens maliciosos.

## TTL y fondos

Cada depósito y retiro extiende el registro, la instancia y el código hasta un máximo objetivo de 518.400 ledgers (aproximadamente 30 días a cinco segundos por ledger, no una garantía temporal), limitado por el máximo vigente de la red. Una **consulta simulada no renueva TTL**. Alguien debe monitorear y llamar `keep_alive` (timelock) o `keep_alive_escrow` con suficiente anticipación y pagar los costos, incluso si el desbloqueo está lejos. Si se archiva un registro, instancia o código, será necesaria su restauración mediante las herramientas Soroban antes de operar. La restauración y el TTL de los propios contratos de token también requieren un plan operativo. El plazo de desbloqueo es independiente del TTL; no hay garantía de disponibilidad continua.

Sin monitoreo y procedimientos de restauración, los fondos pueden quedar inaccesibles. No se ha probado aún ningún escenario de archivado/restauración real.

## Probar y compilar

Requiere Rust 1.92.0, target `wasm32v1-none`, Stellar CLI 30 o posterior y acceso a crates.io. Desde la raíz:

```sh
cd contracts/vault
cargo test
stellar contract build
```

El SDK 30 exige usar `stellar contract build` para compilar el contrato WASM; `cargo build --release --target wasm32v1-none` falla sin la integración de Stellar CLI. La configuración de CI está en `.github/workflows/vault-ci.yml`; instala Stellar CLI 30.0.1. No se incluye un `Cargo.lock`: generarlo y revisarlo en un entorno habilitado antes de exigir compilaciones reproducibles. También deben revisarse la compatibilidad del SDK 30 y los límites reales de TTL de la red antes de cualquier despliegue.

La ejecución de GitHub Actions [49283279567](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/49283279567) completó el paso de tests, pero falló al compilar WASM con Cargo directamente. Los tests cubren depósitos, validación, desbloqueo, doble retiro, nonce, autorizaciones registradas, múltiples registros y reversión ante fallo de token. Faltan ampliar la cobertura de TTL/restauración y tokens maliciosos, probar Testnet y realizar una revisión independiente antes de cualquier uso con fondos. El proyecto no tiene aún IDs de contrato, hashes ni enlaces de despliegue verificados.
