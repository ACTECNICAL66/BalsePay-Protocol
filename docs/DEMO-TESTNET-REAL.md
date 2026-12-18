# Ensayo real de pago en Stellar Testnet

Esta herramienta es **para Testnet solamente**. Genera dos cuentas efímeras en memoria, pide fondos de prueba a Friendbot, crea una solicitud con la API local, envía **una** transferencia de 1 XLM de prueba y consulta la verificación de esa solicitud a través de Horizon Testnet. No usa ni pide claves existentes y no está diseñada para Mainnet ni fondos reales.

## Antes de ejecutar

- Necesitás Node 22.13 o posterior de la serie 22, instalar dependencias del backend con `npm ci`, y acceso HTTPS a `horizon-testnet.stellar.org` y `friendbot.stellar.org`.
- Ejecutá en una máquina confiable. Las claves efímeras existen en la memoria del proceso; no se escriben deliberadamente en archivos ni se imprimen, pero un equipo comprometido o un volcado de memoria podría exponerlas. No uses las cuentas para otro propósito: al terminar el proceso se pierden las claves y no se pueden recuperar los XLM de prueba.
- Se imprimen dirección **pública**, memo, importe y hash; cualquiera con estos datos puede consultar la actividad en la red. No se imprime el enlace privado del checkout. El checkout y la base en memoria se pierden al terminar: esto es un ensayo aislado, no persistencia de un comercio.
- La dirección y el hash son públicos, pero no pegues claves privadas, semillas, API keys ni enlaces privados en el chat.

```sh
cd backend
npm ci
npm run demo:testnet -- --confirm-testnet
```

Sin `--confirm-testnet`, la herramienta solo muestra ayuda y no contacta la red. Antes de financiar o enviar, comprueba la passphrase de Horizon. Genera las cuentas, solicita fondos en Friendbot y obtiene la secuencia del emisor. Después crea una solicitud local con destino a la cuenta receptora, monto 1 XLM y memo generado; firma con la cuenta efímera y envía **una sola vez** a Horizon Testnet. Antes de enviar informa `phase: before_submission` y el hash calculado. Tras confirmar y comprobar la operación con la API, muestra `phase: verified`, ledger e ID de operación. Solo ese último resultado representa verificación exitosa por la API; consultar también un explorador y conservar la evidencia pública según corresponda.

Si la respuesta de envío se pierde o es inesperada, el estado es **desconocido**, no se reenvía automáticamente y se muestra el hash. Consultá ese hash en Horizon Testnet antes de actuar; un error de red o un 404 no demuestra inmediatamente que haya fallado. No correr otra demo suponiendo que el primer pago no ocurrió. Si la API no puede verificar, se informa el hash pero la base de memoria ya no se conserva; inspeccioná manualmente el hash y la operación, y repetí una prueba nueva solo después de resolver el estado anterior. La comprobación utiliza un único proveedor y no constituye una auditoría.

Los tests `backend/test/testnet-demo.test.js` usan un proveedor **simulado** y no constituyen evidencia de una transacción real. El operador reportó una ejecución real en Windows con resultado `verified`; los datos y sus limitaciones figuran en el [registro](DEPLOYMENT_TXS.md). Desde este entorno Horizon y Friendbot devolvieron error de conexión, por lo que todavía no se pudo comprobar esa transacción independientemente aquí.
