# BalsePay — contrato experimental de bóveda

**Preparación Mainnet (no autorización para desplegar):** consultá el [checklist de preparación](MAINNET-READINESS.md). El estado sigue siendo **NO LISTO**.

> **No desplegar en Mainnet ni depositar fondos reales.** Este contrato sigue experimental y no está auditado. El workflow de contrato ejecuta `cargo test --locked`, Clippy y build WASM; el run [50711554029](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/50711554029), sobre `bb576d9`, pasó esos pasos. Esto demuestra compilación y tests en CI, no seguridad ni aptitud Mainnet. El pago web Testnet reportado en `docs/DEPLOYMENT_TXS.md` es evidencia del flujo de pagos de la app, **no** un despliegue o prueba on-chain de este Vault. No hay integración del Vault en la app ni despliegue Vault Testnet verificado en este repositorio.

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

La interfaz React incluye ahora flujos Soroban preparados para crear y consultar timelocks de XLM Testnet y los controles escrow de USDC Testnet. Las llamadas usan simulación RPC, ensamblado de autorización, firma explícita en Freighter, envío y polling; no se ejecutan hasta que exista un Contract ID configurado. La integración de escrow requiere el SAC USDC de Testnet y la del timelock usa el SAC nativo XLM derivado de la passphrase Testnet. El contrato sigue siendo experimental y no cuenta con despliegue Vault Testnet verificado en este repositorio; la implementación cliente no equivale a prueba en red. El escrow es para tokens SEP-41/Soroban; no acepta XLM nativo por esta interfaz ni convierte el activo clásico USDC Testnet en SAC. Una vez que release o refund se confirma, el estado es terminal; no hay disputa/arbitraje, cancelación unilateral ni resolución de desacuerdos. El comprador es el único que puede autorizar la liberación o el reembolso.

Solo se deben considerar tokens que sigan el estándar y se hayan evaluado: un contrato de token arbitrario puede ejecutar lógica inesperada. Las operaciones de token fallidas deben revertir la invocación completa; las pruebas existentes lo contemplan, pero no sustituyen una evaluación de tokens maliciosos.

## TTL y fondos

Cada depósito y retiro extiende el registro, la instancia y el código hasta un máximo objetivo de 518.400 ledgers (aproximadamente 30 días a cinco segundos por ledger, no una garantía temporal), limitado por el máximo vigente de la red. Una **consulta simulada no renueva TTL**. Alguien debe monitorear y llamar `keep_alive` (timelock) o `keep_alive_escrow` con suficiente anticipación y pagar los costos, incluso si el desbloqueo está lejos. Si se archiva un registro, instancia o código, será necesaria su restauración mediante las herramientas Soroban antes de operar. La restauración y el TTL de los propios contratos de token también requieren un plan operativo. El plazo de desbloqueo es independiente del TTL; no hay garantía de disponibilidad continua.

Sin monitoreo y procedimientos de restauración, los fondos pueden quedar inaccesibles. No se ha probado aún ningún escenario de archivado/restauración real.

## Probar y compilar

Requiere Rust 1.92.0, target `wasm32v1-none`, Stellar CLI 30 o posterior y acceso a crates.io. Desde la raíz:

```sh
cd contracts/vault
cargo test --locked
stellar contract build
```

### Despliegue manual en Testnet (requiere decisión y credenciales del operador)

El build WASM no despliega el contrato. Para desplegar, iniciá sesión en Stellar CLI con una identidad de despliegue financiada en Testnet y verificá explícitamente que el alias de red apunte a Testnet. Nunca pegues secretos en el repositorio ni en el frontend.

```sh
stellar keys generate deployer --network testnet
stellar keys address deployer
stellar contract deploy --wasm target/wasm32v1-none/release/balsepay_vault.wasm --source deployer --network testnet
```

La generación de la clave solo corresponde si el operador todavía no tiene una identidad segura; resguardá la clave fuera del repositorio. El comando puede imprimir un Contract ID. Verificalo en un explorador/RPC Testnet y documentá el ID solo después de comprobar que corresponde al WASM esperado. Este repositorio no contiene actualmente un ID verificado ni evidencia de deploy. No configures un valor ficticio.

Para habilitar la lectura desde la app, configurá `VITE_SOROBAN_CONTRACT_ID` con el Contract ID Testnet verificado y `VITE_BALSEPAY_TESTNET_USDC_SAC_ID` con el SAC compatible verificado. Sin ambas direcciones válidas, la integración falla de forma cerrada y no envía fondos; `VITE_BALSEPAY_VAULT_TESTNET_ID` queda como fallback de compatibilidad para despliegues anteriores.

El SDK Soroban usado requiere el flujo `stellar contract build` para producir el WASM. La configuración actual de CI está en `.github/workflows/vault-ci.yml` e instala Stellar CLI. El contrato versiona `Cargo.lock`; CI exige que exista y ejecuta con `--locked`. Revisa y actualiza dependencias de forma deliberada, no generes el lockfile dinámicamente en CI.

El run reciente [50711554029](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/50711554029), para el commit `bb576d9`, pasó tests de contrato, Clippy y compilación WASM. Las pruebas incluyen depósitos, validación, desbloqueo, doble retiro, nonce e IDs por propietario, autorización, estados terminales de escrow y rollback ante fallo de token. Siguen pendientes pruebas realistas de TTL/archivo/restauración, tokens maliciosos y escenarios de integración. La verificación reportada por el operador de pagos Testnet de la aplicación no demuestra el despliegue ni el flujo on-chain de este Vault. Antes de cualquier consideración Mainnet hacen falta despliegue y lifecycle de Vault en Testnet, evidencia verificable, auditoría/revisión independiente y cierre documentado de todos los hallazgos. No hay ID de contrato Vault Testnet verificado registrado aquí.
