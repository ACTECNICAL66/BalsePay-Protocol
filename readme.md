# BalsePay Protocol

Protocolo sobre **Stellar** y **Soroban** para pagos instantáneos divididos en una sola transacción y bóvedas programables con bloqueo temporal, links de cobro auditables y trazabilidad en tiempo real.

## ¿Qué resuelve?
- **Pagos instantáneos y división automática:** Permite repartir montos entre múltiples cuentas en una sola operación sobre Stellar, ideal para gastos compartidos, equipos o cobros rápidos.
- **Bóvedas programables (Soroban):** Facilita el depósito y bloqueo de fondos con condiciones o plazos de liberación y retiros auditables.
- **Trazabilidad en red:** Cada operación relevante queda respaldada con su hash de transacción (`tx`) verificable en el explorador de Stellar.

## Arquitectura del repositorio
- `contracts/vault/`: Smart contract en Rust/Soroban para bóvedas, bloqueo temporal y pruebas unitarias.
- `frontend/src/config/`: Configuración de redes (**Stellar Testnet** y **Stellar Mainnet**), endpoints Horizon/Soroban RPC y explorador.
- `frontend/src/lib/`: Conexión de wallet (**Freighter**), lógica de split payments, cliente de bóveda y generación de cobros.
- `frontend/src/components/`: Interfaz de usuario, selector de red, módulos de pago/bóveda e inspector de transacciones.

## Redes y despliegue
- **Red de desarrollo y pruebas:** Stellar Testnet
- **Red objetivo de lanzamiento:** Stellar Mainnet
- **Autor:** Alejandro Cantón (`@ACTECNICAL66`) — *Ship It Argentina: Builder Challenge (BAF × Stellar)*