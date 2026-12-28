# BalsePay: cambios y alcance de la web

Este documento resume las funciones disponibles en el código de esta rama. La «app» es una aplicación **web adaptable**, no una aplicación nativa de Android o iOS. Que una función esté en el repositorio no significa que esté desplegada: la versión anterior de Vercel no incluye automáticamente el backend ni estas actualizaciones.

## Presentación y app web

- Página de presentación, navegación a la app, adaptación a pantallas pequeñas y cambio de tema.
- Panel Stellar con Freighter, selección de Testnet/Mainnet y revisión de red y cuenta antes de firmar. El panel incluye envío de XLM, división de pagos, solicitudes por enlace o QR y actividad guardada en el navegador. Hay que comprobar transacciones y red antes de operar; no usar fondos reales para probar esta fase.
- Developer Hub: borradores locales SEP-7, lectura de URI admitidas, catálogo básico de activos, agenda local y generador de snippet. La compatibilidad de otras wallets y la autenticidad o liquidez de activos no fueron verificadas.
- Simulador local de firmas y eventos: usa ejemplos sintéticos, no recibe ni envía los webhooks de la API y no confirma pagos.

## Checkout y operaciones Testnet

- Checkout XLM de Testnet por enlace privado: monto, destino, memo, QR, URI de wallet, estado, actualización manual y evidencia cuando el servidor verifica. El enlace permite leer la solicitud y no expira.
- Centro de operaciones `/?operations=webhooks`: resumen adaptable con accesos a cobros, detector, webhooks y comercios; ingreso de clave del servidor, formulario para crear solicitudes, copiar y abrir checkout, y verificación manual de transacciones por hash. La creación y verificación no firman ni envían pagos. Si se pierde la respuesta al crear, la misma pestaña puede reintentar y recuperar el enlace mediante idempotencia, siempre que se conserven la base y el secreto del servidor.
- Estado agregado del detector opcional de Horizon y panel para listar eventos, inspeccionar entregas y programar reenvíos. Un 2xx no demuestra qué hizo el receptor después. Activado no significa sano ni al día.
- Administración experimental para crear comercios y emitir o revocar sus claves. Solo el administrador puede hacerlo; una clave de comercio restringe las solicitudes autenticadas a ese comercio. Las claves se muestran solo al crearse. La clave administradora crea solicitudes en el ámbito heredado, no a nombre de un comercio.
- Diseño adaptable del checkout y centro de operaciones; el flujo de creación y verificación fue probado en navegador de escritorio y móvil con datos y Horizon **simulados**.

## Backend y límites

- API Node/SQLite con solicitudes persistentes, idempotencia opcional en creación, verificación Testnet mediante un Horizon fijo, prevención de reutilización de evidencia y detector opcional con checkpoints. El panel requiere el secreto estable de idempotencia documentado en la guía.
- Cola persistente y firma HMAC de webhooks; destinos y secretos separados por comercio configurados por el operador. Sin configuración, los eventos permanecen pendientes. Hay reintentos y pueden existir duplicados.
- El frontend debe compartir origen con la API mediante proxy; el despliegue estático por sí solo no proporciona el servicio. Configuración, migración y advertencias en [API-TESTNET.md](API-TESTNET.md).
- **Pendiente:** transacción real de los flujos de la app en Testnet, usuarios y roles, expiración/revocación de enlaces, protección operacional y revisión independiente de seguridad. El Vault Soroban tiene despliegue Testnet documentado, pero sus flujos funcionales no están demostrados. No se afirma paridad con otras plataformas, auditoría ni aptitud para producción.
