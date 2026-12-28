# Guía de evidencia en Stellar Testnet

Esta guía requiere una computadora con acceso a Testnet. **No se ejecutó un despliegue ni una transacción on-chain desde este entorno durante esta sesión.** El Vault sí tiene un despliegue Testnet documentado en [`DEPLOYMENT_TXS.md`](DEPLOYMENT_TXS.md); no hay evidencia aquí de una transacción funcional de timelock o escrow. La bóveda es experimental y no auditada: utilizar exclusivamente XLM y tokens de prueba de Testnet, nunca fondos reales ni Mainnet.

## Antes de comenzar

- Instalá Node.js 22, Rust 1.92.0, el target `wasm32v1-none` y Stellar CLI 30.0.1 o posterior. El código del contrato se prueba con `cargo test` y se compila con `stellar contract build`.
- Necesitás conectividad al RPC y Horizon de Testnet, Friendbot y Stellar Expert. Testnet puede reiniciarse y borrar su historial o cuentas.
- Usá una identidad nueva solo para pruebas. No compartas claves, frases semilla, archivos de identidad ni XDR firmado. No los subas al repositorio. La CLI almacena información sensible en su directorio de configuración: protegelo y mantenelo fuera del repositorio. Ignorar `.stellar/` no sustituye revisar lo que se sube.
- Nunca escribas una clave privada en comandos ni mensajes. Anotá únicamente direcciones públicas, hashes, ledger e ID de contrato.

## 1. Crear una identidad de prueba

En tu propia computadora, fuera del repositorio, generá y fondeá una identidad con Friendbot. Si el nombre ya existe, elegí otro; **no uses `--overwrite`**. El parámetro `--config-dir` conserva la identidad fuera del proyecto y debe usarse también en los comandos posteriores:

```sh
stellar --config-dir "$HOME/.config/balsepay-testnet" keys generate balsepay-test --network testnet --fund
stellar --config-dir "$HOME/.config/balsepay-testnet" keys address balsepay-test
```

La segunda orden muestra la dirección pública. Si Friendbot falla, no continúes hasta fondear la cuenta de prueba. No uses una clave de Mainnet para este procedimiento.

## 2. Compilar y desplegar la bóveda de prueba

Desde la raíz del repositorio:

```sh
cd contracts/vault
cargo test
stellar contract build
stellar --config-dir "$HOME/.config/balsepay-testnet" contract deploy \
  --network testnet --source balsepay-test \
  --wasm target/wasm32v1-none/release/balsepay_vault.wasm
```

El comando interactúa con la red y consume XLM **de prueba**. Revisá la salida: el ID del contrato (`C…`), el hash WASM y los hashes de transacción son identificadores distintos. El despliegue puede incluir transacciones separadas para subir WASM y crear el contrato. Si la salida no muestra un hash o el resultado es ambiguo, revisá el historial Testnet de la cuenta en Stellar Expert antes de reintentar. No deduzcas ni inventes hashes. Guardá el ID y los hashes únicamente después de verificar que son de esa operación en Testnet.

Un despliegue exitoso **no demuestra** que la bóveda sea segura ni que sus funciones hayan sido probadas. Para probar depósito y retiro reales hacen falta un token de prueba y autorización de cada actor; consultá la receta propuesta en [FUNCIONES-TESTNET.md](FUNCIONES-TESTNET.md), que todavía no fue validada de extremo a extremo. La transacción de despliegue tampoco sustituye un pago desde BalsePay para la Misión 02.

## 3. Pago real de prueba para la Misión 02

1. Fondeá dos cuentas Testnet de prueba; instalá Freighter y seleccioná Testnet tanto en Freighter como en BalsePay.
2. En `frontend`, ejecutá `npm ci` y `npm run dev`. Entrá a la app y conectá Freighter.
3. Enviá una cantidad pequeña de XLM de prueba desde Pago al Toque a la segunda cuenta existente. Conservá suficiente XLM de prueba para reserva y comisiones. Revisá la operación antes de firmar.
4. Una vez confirmada, copiá el hash de **Actividad reciente**, abrí Stellar Expert y verificá red, estado y detalles de la operación. No publiques secretos. Si queda pendiente o el resultado es incierto, buscá el hash antes de reintentar.

## 4. Verificar y registrar evidencia

Desde la raíz, con Node.js 22 y acceso a red, verificá un hash público de transacción (sin `<` ni `>`):

```sh
node scripts/testnet/verify.mjs horizon HASH_DE_PAGO
node scripts/testnet/verify.mjs rpc HASH_DE_TRANSACCION_DE_CONTRATO
```

El verificador es de **solo lectura**: comprueba la passphrase de Testnet y que el servicio indique éxito y ledger. No firma ni envía transacciones, no crea claves ni modifica archivos. El RPC conserva un historial limitado: `NOT_FOUND` no demuestra que la transacción haya fallado; verificá también en Horizon o el explorador. Los servicios pueden estar caídos o cambiar sus respuestas.

Para contrastar que un lote coincide exactamente con las operaciones on-chain, creá un JSON privado local con `source`, `asset` y `payments` esperados y ejecutá el modo `batch`:

```json
{
  "source": "DIRECCION_PUBLICA_G_DE_ORIGEN",
  "asset": { "type": "native" },
  "payments": [
    { "destination": "DIRECCION_PUBLICA_G_DESTINO_1", "amount": "1.2500000" },
    { "destination": "DIRECCION_PUBLICA_G_DESTINO_2", "amount": "0.7500000" }
  ]
}
```

```sh
node scripts/testnet/verify.mjs batch HASH_DE_TRANSACCION /ruta/local/plan.json
```

Usá direcciones G reales en el archivo local; los textos del ejemplo son marcadores y no pasan validación. El modo `batch` compara red, éxito, ledger, cuenta de origen, activo y **todas** las operaciones payment con destinos y montos del plan; acepta hasta 100 pagos, no altera la cadena y no sube el archivo. Guarda el plan fuera del repo y no lo incluyas en una captura si contiene datos que no querés publicar. Esta coincidencia verifica operaciones, no quién controla las cuentas, el propósito comercial ni seguridad del software.

Comprobá manualmente en el explorador la fecha, la operación y su relación con BalsePay. El verificador no prueba que el contrato sea seguro. Solo entonces agregá evidencia real a `docs/DEPLOYMENT_TXS.md`; diferenciá hash de transacción, hash WASM e ID de contrato. Si la verificación falla, no registres la transacción como exitosa.
