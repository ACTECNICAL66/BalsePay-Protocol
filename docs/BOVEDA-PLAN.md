# La Bóveda: plan técnico y borrador experimental

**Estado:** hay un primer borrador de contrato en `contracts/vault/`, pero no hay cliente ni interfaz. Este entorno no tiene Rust/Cargo ni acceso a Stellar Testnet, por lo que el contrato no pudo compilarse ni probarse aquí. Es experimental: no desplegarlo ni usarlo con fondos hasta completar las pruebas y la auditoría.

## Diseño propuesto para revisión

- **Custodia:** un contrato Soroban mantiene saldos en el contrato de token especificado; cada depósito crea un registro independiente con depositante, beneficiario, token, monto en unidades mínimas y fecha de desbloqueo en segundos de ledger.
- **Autorización:** el depositante autoriza el depósito y el beneficiario autoriza su retiro. No usar un administrador capaz de retirar fondos ajenos; definir expresamente cancelación, depósitos al mismo beneficiario y comportamiento de tokens no estándar antes de implementar.
- **Bloqueo temporal:** comparar la fecha con el timestamp de ledger, nunca con el reloj del navegador. Validar cantidades positivas, direcciones, límites de tiempo, overflow y retiros repetidos. Registrar estado antes de interactuar con tokens y comprobar el comportamiento ante fallos y reentradas.
- **Persistencia:** planificar TTL y restauración de almacenamiento Soroban tanto para registros como para el contrato; no asumir que extender TTL al crear alcanza para toda la vida del depósito. Documentar costos, límites de la red, quién paga extensiones/restauración y cómo recuperar registros archivados.
- **Cliente/UI:** contrato y token deben configurarse por red; simular con RPC, revisar autorización y red antes de firmar, enviar y consultar el estado final. Mostrar hash, ledger y enlace al explorador sin confundir pendiente con exitoso. No guardar claves privadas.
- **Historia:** eventos y/o indexador; no suponer que el contrato ofrece búsquedas históricas ilimitadas. La UI debe detectar límites y posibles caídas del RPC.

## Criterios mínimos antes de usar fondos

1. Rust y Stellar CLI instalados; contrato compilado a WASM reproducible y tests ejecutados en CI.
2. Tests de autorización de ambos actores, transferencia correcta, montos inválidos, retiro temprano, retiro exacto al desbloquear, doble retiro, persistencia/TTL, múltiples bóvedas y fallo de token.
3. Pruebas de integración sobre Testnet con fondos de prueba; registrar IDs y hashes reales por red.
4. Revisión independiente de seguridad, verificación de versiones/ABI y plan de operación, monitoreo y recuperación antes de Mainnet.

Este documento es una propuesta, no una especificación auditada ni una promesa de seguridad.

## Primer borrador de código

Se añadió `contracts/vault/` como implementación experimental junto con pruebas y un workflow `vault-ci.yml`. En [GitHub Actions](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/49283279567), el paso de pruebas pasó, pero falló la compilación WASM. Se propone corregir el workflow para usar Stellar CLI; la corrección aún debe validarse. No debe desplegarse ni usarse con fondos hasta verificar CI, ampliar cobertura de TTL/restauración y tokens maliciosos, probar Testnet y completar una revisión de seguridad. El cliente y la interfaz siguen pendientes. El diseño implementado no usa `init` ni estadísticas globales: cada registro se identifica por `(depositor, nonce)` y se consulta de forma directa.
