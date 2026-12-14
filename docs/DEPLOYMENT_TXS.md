# Registro de transacciones

Todavía no hay transacciones reales de esta entrega verificadas en Stellar Testnet ni en Mainnet. No se incluye ningún hash ficticio.

Para registrar una prueba de Testnet, hacé un pago real con fondos de prueba desde BalsePay. Una vez confirmado, abrí **Actividad reciente**, copiá el hash y consultá el enlace del explorador. Agregá fecha, red, hash, ledger y enlace de Stellar Expert a este archivo; comprobá que la página corresponda a Testnet y que la operación haya tenido éxito antes de presentar evidencia.

No incluyas claves privadas, frases semilla ni XDR firmado. Si el resultado es ambiguo o pendiente, revisá el hash antes de volver a enviar. El historial local no reemplaza la información on-chain.

## Estado de verificación de CI

En `main`, el commit [`8004e789fe0674705be4befc56c3cb8368ca3a4a`](https://github.com/ACTECNICAL66/BalsePay-Protocol/commit/8004e789fe0674705be4befc56c3cb8368ca3a4a) tiene las siguientes ejecuciones exitosas:

- [Frontend CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/49286021549): tests y compilación del frontend.
- [Vault contract CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/49286021372): tests del contrato y compilación WASM.

Estas corridas no son transacciones ni despliegues y no sustituyen evidencia on-chain. Para ejecutar pruebas reales y verificar sus hashes, consultá [TESTNET-GUIA.md](TESTNET-GUIA.md). Nunca registres un hash WASM o ID de contrato como si fuera un hash de transacción.
