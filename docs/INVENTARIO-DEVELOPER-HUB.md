# Inventario de implementación — Developer Hub

Este documento describe lo implementado, no una hoja de ruta ni una certificación. Los cambios se encuentran en el código fuente del proyecto; el Hub es una función local del navegador, no una plataforma de pagos alojada.

## Acceso e interfaz

- `frontend/src/App.tsx`: agrega enlaces a `#developer` en la navegación del panel, monta `DeveloperHub` y le pasa la red seleccionada y el estado disponible de Freighter. El panel de pagos existente sigue separado.
- `frontend/src/developer/DeveloperHub.tsx`: interfaz para crear y analizar borradores SEP-7, mostrar URI y QR, editar una agenda local, generar/verificar eventos sintéticos y ver un snippet. Muestra red y advertencias; si se cambia un campo, descarta el resultado anterior. Un borrador importado con otra red muestra una advertencia sin cambiar la red del panel. Si la agenda no se puede cargar, bloquea su sobrescritura.
- `frontend/src/developer/developer.css`: presentación adaptable del apartado, tarjetas, formularios y avisos.

## Datos y lógica

- `frontend/src/types/developer.ts`: tipos para `PaymentIntent` local, `AssetConfig`, contacto y evento de demostración. El ID del borrador es local, no una referencia de pago on-chain.
- `frontend/src/config/assets.ts`: configura XLM nativo o un activo clásico personalizado por red, validando formato del código y emisor. No mantiene un registro de activos verificados ni consulta trustlines.
- `frontend/src/lib/paymentIntent.ts`: `createIntent` valida datos y toma una copia del activo y memo; `buildSep7` construye una URI `pay` sin firmar; `parseSep7` acepta un subconjunto explícito y rechaza, entre otros, parámetros duplicados, desconocidos, firmas, callbacks y codificación UTF-8 inválida. Soporta destinos G/M, activos clásicos, montos opcionales y memo texto/ID. Sin passphrase interpreta Mainnet; Testnet se especifica por passphrase. No se identifica al solicitante ni se comprueba el pago.
- `frontend/src/lib/addressBook.ts`: valida alias/direcciones, evita alias duplicados, limita a 100 entradas y guarda/lee mediante `localStorage`. No sincroniza ni verifica titulares.
- `frontend/src/lib/webhookSigner.ts`: genera eventos ficticios con `simulated: true` y firma/verifica el texto mediante HMAC-SHA256 en Web Crypto. No envía solicitudes de red.
- `frontend/src/lib/embedSnippet.ts`: genera un enlace HTML estático, escapando separadores de parámetros; no es un SDK ni checkout.
- `frontend/src/lib/clipboard.ts`: copia por acción del usuario, con error legible si el portapapeles no está disponible o deniega acceso.
- `docs/COMPARATIVA-COSMOS-PAY.md`: compara la funcionalidad real del Hub con las características declaradas por el repositorio de Cosmos Pay.
- `docs/DEVELOPER-HUB.md`: instrucciones de uso, pruebas y limitaciones de los flujos.

## Pruebas agregadas

- `frontend/src/config/assets.test.ts`: XLM, activos personalizados y entradas inválidas.
- `frontend/src/lib/paymentIntent.test.ts`: round-trip SEP-7, redes, datos anidados, destinos muxed, validación y rechazo de entradas ambiguas o mal codificadas.
- `frontend/src/lib/addressBook.test.ts`: duplicados, direcciones y validación al cargar/guardar.
- `frontend/src/lib/webhookSigner.test.ts`: eventos ficticios, vector HMAC conocido, límites, secreto distinto y alteración del mensaje.
- `frontend/src/lib/embedSnippet.test.ts`: escape HTML y rechazo de enlaces inseguros.
- `frontend/src/lib/clipboard.test.ts`: copia exacta y manejo de fallos del portapapeles.
- `frontend/src/developer/DeveloperHub.test.tsx`: render y advertencias, incluyendo bloqueo ante agenda ilegible. Las pruebas unitarias no prueban una wallet o transacción real.

## Cómo revisar exactamente los cambios

Dentro de este checkout, compará con el commit anterior al Hub y abrí cada diff o archivo:

```sh
git diff --stat af9e51b..HEAD
git diff af9e51b..HEAD -- frontend/src/lib/paymentIntent.ts
git diff af9e51b..HEAD -- frontend/src/developer/DeveloperHub.tsx
git log --oneline af9e51b..HEAD
```

Para ejecutarlo localmente:

```sh
cd frontend
npm ci
npm test
npm run build
npm run dev
```

Abrí la app, elegí **Abrir app → Developer Hub**. Ninguna de estas acciones requiere conectar una wallet ni mover fondos. No se modificaron `contracts/vault/` ni `scripts/testnet/` para esta funcionalidad; la bóveda permanece experimental y no integrada. La compatibilidad de wallets externas y la recepción real de pagos no se verificaron.
