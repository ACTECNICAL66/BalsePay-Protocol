# Verificación de evidencia Testnet

Herramienta de solo lectura para comprobar un **hash de transacción público** en Stellar Testnet. Requiere Node.js 22 y conectividad a los servicios de la red. No crea claves, no firma, no envía transacciones ni modifica el registro de evidencia.

Desde la raíz del repositorio:

```sh
node scripts/testnet/verify.mjs --help
node scripts/testnet/verify.mjs horizon HASH_REAL
node scripts/testnet/verify.mjs rpc HASH_REAL
node --test scripts/testnet/*.test.mjs
```

Reemplazá `HASH_REAL` por los 64 caracteres hexadecimales del hash confirmado, no por una clave privada, ID de contrato ni hash WASM. No pegues frases semilla o secretos en comandos o mensajes.

- `horizon` confirma la passphrase de Testnet y consulta estado, hash y ledger en Horizon.
- `rpc` confirma la passphrase de Testnet y consulta estado y ledger con `getTransaction`. Sus métodos se limitan a `getNetwork` y `getTransaction`; no se puede usar esta herramienta para enviar transacciones.
- `NOT_FOUND` puede significar que el RPC ya no conserva la transacción; no demuestra que haya fallado. Un error de red o HTTP tampoco demuestra éxito ni fracaso.
- Una consulta exitosa **no verifica el tipo de operación, el contrato invocado ni su relación con BalsePay**. Revisá esos detalles manualmente en Stellar Expert antes de registrar o presentar evidencia. Tampoco prueba la seguridad del contrato.

Los tests usan respuestas simuladas y cubren validación de hash, errores de red, estados, redes incorrectas y salida de la CLI. No representan transacciones reales ni comprueban la disponibilidad de Horizon o RPC. GitHub Actions los ejecuta junto con las pruebas del frontend.
