# Developer Hub: laboratorio Stellar

El Developer Hub es un apartado **local, sin backend**, inspirado en el tipo de experiencia de plataformas para desarrolladores. Está dentro de la app: abrí BalsePay → **Abrir app** → **Developer Hub**. El prototipo no copia código de terceros ni implementa sus servicios.

## Qué permite

1. Seleccioná Testnet o Mainnet en el panel. La red mostrada es la seleccionada, no una prueba de conectividad. Mainnet puede involucrar fondos reales. Freighter es la única integración directa existente: la cuenta y la red se comprueban antes de firmar en el flujo de pagos del panel. Otras wallets no están integradas ni probadas; algunas pueden manejar enlaces SEP-7 externamente.
2. Creá un borrador con destino Stellar G o M, XLM o activo clásico personalizado (código y cuenta emisora G), monto decimal opcional de hasta 7 decimales, memo texto/ID y mensaje opcionales. Los memos tienen los límites de Stellar; el mensaje es informativo, **no es memo on-chain**. Solo XLM está incluido en el catálogo. No verificamos activos, emisores, trustlines, balances, liquidez ni identidad de destinatarios.
3. La URI `web+stellar:pay` y su QR son solicitudes **sin firmar**; no envían pagos. Se incluye la passphrase de Testnet y se omite en Mainnet, siguiendo SEP-7. El ID aleatorio es solo local y **no** se agrega a la URI ni identifica un pago en la red. Abrir un enlace en una wallet externa depende de su compatibilidad y configuración. Verificá destino, activo, importe, memo y red en la wallet antes de aprobar.
4. También podés analizar una URI pegada. Se admite solo el subconjunto `pay` mostrado: destino, monto, código/emisor, memo de texto o ID, mensaje y passphrase de red. Si la passphrase falta se interpreta **Mainnet**. Se rechazan parámetros duplicados, desconocidos, firmas, `origin_domain`, callbacks, otras redes, otros tipos de memo y otras operaciones: no se verifica la identidad del emisor. Importar no cambia la red del panel ni ejecuta nada. No todos los enlaces SEP-7 válidos son compatibles.
5. La agenda se guarda en `localStorage` del navegador, sin sincronización ni cifrado; no almacenes información sensible. Validamos formato de dirección y alias, no al titular. Si el almacenamiento falla, se avisa. Los activos personalizados no se guardan como catálogo verificado.
6. El simulador crea JSON con `simulated: true` y firma los bytes UTF-8 exactos con HMAC-SHA256 en el navegador. El secreto se mantiene en memoria de la página; usá únicamente un secreto de prueba. Se puede editar el payload y verificar la firma hexadecimal. Los nombres `payment.settled` y `vault.unlocked` son ejemplos ficticios, **no** reflejan una liquidación o desbloqueo. No hay envío HTTP, endpoint, reintentos, prevención de replay ni claves de producción; este mecanismo no es un protocolo de webhook de producción.
7. El snippet generado es un enlace HTML estático escapado. No es un checkout alojado, SDK, API, widget de pago ni seguimiento de transacciones. En producción, generar solicitudes y validar pagos requiere una implementación propia de servidor, confirmación de red y controles de seguridad.

Una URI sin monto permite que la wallet solicite el monto. Solo importamos direcciones y activos en el subconjunto validado; las implementaciones externas pueden admitir más variantes. Consultá [SEP-7](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0007.md).

## Pruebas

```sh
cd frontend
npm ci
npm test
npm run build
npm run dev
```

Abrí la app, creá una solicitud Testnet con una dirección válida, analizá el enlace generado, añadí y eliminá un contacto y firmá un evento con un secreto de prueba. Modificá el payload y verificá que la firma falle. No es necesario conectar una wallet ni enviar una transacción. Para probar la integración real de Freighter se necesita extensión, cuenta y red coincidentes; ningún test simulado demuestra una operación on-chain.

La bóveda de `contracts/vault/` está desplegada en Testnet según la evidencia pública, pero sigue siendo experimental, no auditada y sin integración con este hub. Ninguna función del simulador demuestra el despliegue ni la seguridad del contrato; el ciclo de vida del Vault tampoco está demostrado por esta evidencia.

Para revisar los archivos y funciones concretas, consultá el [inventario de implementación](INVENTARIO-DEVELOPER-HUB.md).

Los botones de copia de URI y snippet requieren permiso de portapapeles; si falla, podés seleccionar el texto y copiarlo manualmente.
