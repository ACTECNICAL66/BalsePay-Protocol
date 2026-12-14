# BalsePay — contrato experimental de bóveda

> **No desplegar ni depositar fondos.** Este código es un primer borrador de implementación, no está auditado ni compilado o probado en este entorno. No hay cliente web ni despliegue Testnet en esta entrega. La ejecución de CI propuesta también está pendiente de subirse y ejecutarse. Los tests escritos aquí no son evidencia de que ya hayan pasado.

## Diseño

El contrato gestiona múltiples depósitos de tokens Soroban. Cada registro se identifica por `(depositor, nonce)`; cada depositante elige un `u64` que no haya utilizado antes. No hay inicializador, administrador, rescate, cancelación, renovación automática ni índice global. Esto evita introducir un administrador privilegiado o un contador global que deba mantenerse vivo indefinidamente.

- `deposit_timelock(depositor, beneficiary, token_address, nonce, amount, unlock_timestamp)`: requiere autorización del depositante, valida monto positivo y fecha futura y transfiere el token al contrato. `amount` está expresado en las unidades mínimas de **ese** token. `unlock_timestamp` usa segundos Unix del ledger.
- `withdraw(depositor, nonce)`: requiere autorización del beneficiario registrado y permite retirar desde el instante exacto de desbloqueo. No se puede retirar dos veces ni reutilizar un nonce.
- `get_vault(depositor, nonce)`: consulta pública sin modificar el estado.
- `keep_alive(depositor, nonce)`: cualquier cuenta puede pagar por extender el TTL de un registro vivo y la instancia/código del contrato.

Solo se deben considerar tokens que sigan el estándar y se hayan evaluado: un contrato de token arbitrario puede ejecutar lógica inesperada. Las operaciones de token fallidas deben revertir la invocación completa; los tests lo contemplan, pero aún falta ejecutarlos.

## TTL y fondos

Cada depósito y retiro extiende el registro, la instancia y el código hasta un máximo objetivo de 518.400 ledgers (aproximadamente 30 días a cinco segundos por ledger, no una garantía temporal), limitado por el máximo vigente de la red. Una **consulta simulada no renueva TTL**. Alguien debe monitorear y llamar `keep_alive` con suficiente anticipación y pagar los costos, incluso si el desbloqueo está lejos. Si se archiva un registro, instancia o código, será necesaria su restauración mediante las herramientas Soroban antes de operar. La restauración y el TTL de los propios contratos de token también requieren un plan operativo. El plazo de desbloqueo es independiente del TTL; no hay garantía de disponibilidad continua.

Sin monitoreo y procedimientos de restauración, los fondos pueden quedar inaccesibles. No se ha probado aún ningún escenario de archivado/restauración real.

## Probar y compilar

Requiere Rust 1.92.0, target `wasm32v1-none` y acceso a crates.io. Desde la raíz:

```sh
cd contracts/vault
cargo test
cargo build --release --target wasm32v1-none
```

La configuración de CI está en `.github/workflows/vault-ci.yml` y se ejecutará en GitHub en push y pull request **después de subir esos archivos**. No se incluye un `Cargo.lock`: generarlo y revisarlo en un entorno habilitado antes de exigir compilaciones reproducibles. También deben revisarse la compatibilidad del SDK 30 y los límites reales de TTL de la red antes de cualquier despliegue.

Los tests cubren depósitos, validación, desbloqueo, doble retiro, nonce, autorizaciones registradas, múltiples registros y reversión ante fallo de token. Faltan ejecutar estas pruebas y ampliar la cobertura de TTL/restauración, tokens maliciosos y una revisión independiente antes de cualquier uso con fondos. El proyecto no tiene aún IDs de contrato, hashes ni enlaces de despliegue verificados.
