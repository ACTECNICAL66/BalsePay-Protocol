# Registro de transacciones

## Pago web en Stellar Testnet — evidencia compartida por el operador

El operador compartió una captura del panel BalsePay con estado **Pago confirmado** y una captura de Stellar Expert para el mismo hash. La captura del explorador muestra estado **Successful**, ledger `6340211`, un pago de **1 XLM nativo**, comisión máxima y cobrada de `0.00001 XLM`, procesado `2026-12-19 23:58:31 UTC`.

- Hash de transacción: `ab813dc2c5d9bcf6e944f7fb259b72f875829271c213d65612f67845e39a6012`.
- Origen visible en la captura: `GAK3MH…JCJLP6`.
- Destino visible en la captura: `GBUG…XWHR`.
- [Abrir el hash en Stellar Expert Testnet](https://stellar.expert/explorer/testnet/tx/ab813dc2c5d9bcf6e944f7fb259b72f875829271c213d65612f67845e39a6012).

**Alcance de esta evidencia:** las capturas son evidencia aportada por el operador; documentan una transferencia Testnet que BalsePay reportó como confirmada y cuyo hash aparece exitoso en la captura del explorador. Desde este entorno no se hizo una consulta independiente a Horizon ni se conserva la imagen como artefacto del repositorio. Esto demuestra un pago de prueba, no auditoría, disponibilidad de producción ni preparación para operar con fondos reales.

## Pruebas adicionales reportadas por el operador

Después de la transferencia documentada arriba, el operador informó que realizó **cuatro pagos Testnet adicionales con distintos importes** y que funcionaron. No se proporcionaron sus hashes ni capturas individuales, así que quedan registrados como resultados reportados, no como verificaciones independientes. El reporte aumenta la evidencia de repetibilidad del flujo; no acredita por sí solo cobertura de casos límite, comportamiento ante errores o seguridad.

## Lote de pagos en Testnet — hash compartido por el operador

El operador compartió el hash [`442fc90aa770179019a702b4175b80eab9b866d6a5f84315738a0b73a5bce88d`](https://stellar.expert/explorer/testnet/tx/442fc90aa770179019a702b4175b80eab9b866d6a5f84315738a0b73a5bce88d) (envió el mismo enlace como “primera” y “segunda”). Stellar Expert muestra la transacción como **Successful**, ledger `6459500`, con dos operaciones de pago nativo XLM: `10 XLM` y `1 XLM`, desde `GAK3MH…JCJLP6` hacia `GBUG…XWHR` en ambos casos.

**Conclusión verificable en el explorador:** el flujo produjo dos operaciones en una transacción Testnet. Las dos operaciones registran la **misma cuenta de destino**, por lo que este hash no demuestra pagos a dos wallets/direcciones diferentes. El operador indica que la prueba involucró wallets distintas; esa descripción no coincide con las direcciones de destino visibles en la cadena y no se presenta como hecho verificado. No contamos con un segundo hash distinto ni con otra dirección de destino para conciliar la diferencia.

La página del explorador muestra fecha `2026-12-26 21:39:20 UTC`. La fecha de referencia disponible para esta sesión es `2026-12-13`; como la fecha del explorador aparece posterior, no usamos ese timestamp para afirmar que la prueba ocurrió dentro de la ventana del hackatón hasta reconciliar la discrepancia. Este registro documenta lo que muestra el explorador, no una afirmación de producción, seguridad o preparación para operar con fondos reales.

## Lote multi-destinatario fallido en Testnet

El operador compartió el hash [`cdfbfa106dfce87e8261a0ec53c38c0c2e7961abbebadec8b0f5bd47d01d9812`](https://stellar.expert/explorer/testnet/tx/cdfbfa106dfce87e8261a0ec53c38c0c2e7961abbebadec8b0f5bd47d01d9812). Stellar Expert lo muestra como **Failed** en ledger `6459815` (fee charged `0.00003 XLM`). La página muestra operaciones para `10 XLM` y `1 XLM` a `GBUG…XWHR`, y `2 XLM` a `GAVA…XDUK`; las dos últimas cuentas no son el mismo destino. La transacción fallida no demuestra que esos pagos se liquidaran: Stellar procesa las operaciones de una transacción atómicamente. No usar este hash como evidencia de pago exitoso. El operador informó después que el fallo se debió a un error de cuenta, ya corregido antes del lote exitoso registrado a continuación; el motivo técnico exacto no se pudo confirmar en la vista consultada.

**Nota de consistencia:** la captura del formulario parece mostrar `23 XLM` para el tercer destinatario, mientras el recibo y la página del explorador indican `2 XLM`. Para el registro prevalecen el detalle de red y el recibo, pero la discrepancia debe aclararse en una repetición controlada. El explorador muestra `2026-12-26 22:05:35 UTC`; la fecha de referencia de esta sesión es `2026-12-13`, por lo que no afirmar elegibilidad temporal del intento sin reconciliar esa diferencia.

## Lote multi-destinatario exitoso en Testnet

El operador compartió el hash [`b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df`](https://stellar.expert/explorer/testnet/tx/b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df). La página de Stellar Expert informa **Successful**, ledger `6459921`, desde `GAK3MH…JCJLP6`. Las operaciones visibles incluyen pagos XLM de `10` y `2` a `GAVA…XDUK`, y `5` a `GBUG…XWHR` (tres pagos; dos destinos distintos). Esto aporta evidencia del operador y del explorador para un lote exitoso con más de un destino. No es una auditoría ni prueba de Mainnet.

El explorador muestra `2026-12-26 22:14:25 UTC`. La fecha de referencia disponible para esta sesión es `2026-12-13`; conservar la observación, pero no afirmar elegibilidad temporal del hackatón hasta reconciliar esa diferencia.

## Pago Testnet reportado por el operador

El operador compartió la salida `phase: verified` del ensayo `backend/scripts/run-testnet-demo.js`, ejecutado en Windows con Node 24.16.0 (versión **fuera del rango admitido** por el proyecto). El script crea cuentas efímeras, una solicitud mediante la API local y una transferencia XLM; verifica la respuesta mediante Horizon Testnet. La salida reportada indica:

- Red: Stellar Testnet; importe: **1.0000000 XLM**.
- Hash: `34776629bb64f27fec5bf01259041ce8e5e0f5e6e57785f501fc2a27f87eed3d`.
- Destino: `GANYRFU6MCKA76S6DOCUIT622BIJ7LKL36QLTGV76ONFGAOW7XV46JCB`.
- Memo: `bpMTvZHr2K_ln7oDG8`; operación: `27126403556212737`; ledger: `6315858`.
- [Consultar en Stellar Expert Testnet](https://stellar.expert/explorer/testnet/tx/34776629bb64f27fec5bf01259041ce8e5e0f5e6e57785f501fc2a27f87eed3d).

**Estado: transacción y operación consultadas por el operador en Horizon Testnet.** Desde su computadora el operador consultó la passphrase de Testnet y el hash: Horizon reportó `successful: true`, el ledger y memo indicados arriba y `created_at: 2026-12-18T14:09:05Z`. Una consulta separada a las operaciones devolvió el ID indicado, tipo `payment`, destino indicado, `asset_type: native`, importe `1.0000000` y `transaction_successful: true`. Los valores coinciden con la salida del ensayo.

Stellar Expert mostró «Transaction not found on Stellar Network», por un motivo que no conocemos. Las consultas reportadas y el ensayo usan el mismo proveedor Horizon, no una fuente independiente; este entorno no pudo acceder a Horizon. El ensayo no demuestra un pago desde la interfaz web o Freighter, ni prueba producción, Mainnet o la bóveda. Usa una base en memoria que se pierde al finalizar. La ejecución fue con Node 24 pese a la advertencia; para reproducción compatible usá Node 22.13+ de la serie 22.

Para registrar otras pruebas, copiá el hash público y consultá el explorador correspondiente; distinguí si se ejecutó mediante API, script o interfaz.

No incluyas claves privadas, frases semilla ni XDR firmado. Si el resultado es ambiguo o pendiente, revisá el hash antes de volver a enviar. El historial local no reemplaza la información on-chain.

## Ensayo web reportado por el operador (Testnet)

En una copia local anterior, el operador conectó Freighter en Testnet, cargó dos cuentas de prueba y abrió un checkout de 1 XLM. El enlace SEP-7 a wallet externa no abrió una aplicación. Después ingresó destino, monto y memo manualmente en «Pago al Toque»; una captura de la actividad local muestra una transacción como **Confirmada**, ledger `6317029`, hash abreviado `a68f57…9772de`. El saldo mostrado es coherente con un pago de 1 XLM más comisión.

Esta es evidencia reportada por el operador y una captura de la interfaz, no una consulta independiente de Horizon desde este entorno. La verificación del checkout no se completó: se perdió el enlace y el intento con un enlace reconstruido devolvió «No se encontró la solicitud». No sabemos si el problema fue la transcripción, el ámbito de la clave o la base activa. No declarar exitoso el recorrido integral ni reenviar el pago. La nueva integración de Freighter en el propio checkout se añadió después y **no ha sido probada con una wallet real**.

## Estado de verificación de CI

En `main`, el commit [`8004e789fe0674705be4befc56c3cb8368ca3a4a`](https://github.com/ACTECNICAL66/BalsePay-Protocol/commit/8004e789fe0674705be4befc56c3cb8368ca3a4a) tiene las siguientes ejecuciones exitosas:

- [Frontend CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/49286021549): tests y compilación del frontend.
- [Vault contract CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/49286021372): tests del contrato y compilación WASM.

Estas corridas no son transacciones ni despliegues y no sustituyen evidencia on-chain. Para ejecutar pruebas reales y verificar sus hashes, consultá [TESTNET-GUIA.md](TESTNET-GUIA.md). Nunca registres un hash WASM o ID de contrato como si fuera un hash de transacción.
