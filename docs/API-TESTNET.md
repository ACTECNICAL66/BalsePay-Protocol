# API, checkout y verificación manual en Testnet

Esta fase añade un servicio Node independiente que persiste **solicitudes de XLM de Testnet** en SQLite y muestra un checkout mediante el frontend existente. Es un prototipo local, **no apto para producción**. Un operador autenticado puede consultar un hash en Horizon Testnet; también hay un detector automático experimental, desactivado por defecto. El operador reportó una ejecución real del ensayo de API y una consulta posterior de la transacción y operación en Horizon con valores coincidentes; [registro y límites](DEPLOYMENT_TXS.md). No pudimos consultarlas desde este entorno y se utilizó Node 24, fuera del rango admitido. La verificación usa un solo proveedor. No usar para entregar bienes ni en Mainnet.

## Flujo

1. Un cliente de confianza envía `POST /api/v1/payment-intents` con una clave de comercio o la clave administradora Bearer, cuenta Stellar G, monto y descripción opcional. La API solo acepta XLM y Testnet; campos de red o activo se rechazan, no se cambian automáticamente.
2. El servidor valida monto exacto (hasta siete decimales), genera un token aleatorio de 256 bits y un memo de texto único probabilístico, y guarda el hash del token junto con los detalles en SQLite. La respuesta devuelve la ruta relativa del checkout y una URI SEP-7 con passphrase de Testnet. El token original no se guarda en la base de datos.
3. Cualquiera con el enlace puede abrir el checkout. El frontend consulta `GET /api/v1/checkouts/{token}` por el mismo origen, valida que los campos coincidan con la URI y muestra datos, QR, enlace y estado **no verificado** hasta que el operador consulte un hash compatible. La descripción es informativa; no se incluye como memo.
4. El checkout ofrece un botón experimental para conectar Freighter y preparar el pago Testnet con destino, monto y memo; la wallet solicita la firma. Antes de pagar vuelve a consultar el estado del servidor y comprueba la red. Una opción alternativa abre una URI SEP-7, cuya compatibilidad depende de la wallet; durante la prueba reportada el enlace externo no abrió nada. El memo por sí solo no demuestra el pago. El operador puede verificar el hash de una transacción propia mediante el endpoint autenticado descrito abajo o habilitar el detector experimental; el checkout permite actualizar el estado manualmente.

**El botón directo a Freighter es nuevo y no se ha probado aún con una wallet real.** Los tests usan mocks. Al firmar se guarda el hash pendiente en `sessionStorage` de la pestaña antes del envío; si no se puede guardar, no se envía. La interfaz muestra el hash y evita un segundo intento en esa pestaña. Este control no coordina otras pestañas, dispositivos o wallets y se pierde al cerrar o borrar la sesión: no garantiza que no existan duplicados. Si hay un resultado incierto, consultá el hash antes de reintentar. Una firma iniciada antes del vencimiento puede finalizar después. El envío confirmado por Horizon no equivale a la verificación del checkout; el detector sigue desactivado por defecto.

El enlace es una capacidad de lectura: tratá el token como privado. Puede quedar en el historial del navegador, logs o sistemas intermediarios; no expongas URLs ni bases de datos. El frontend configura `no-referrer` y la API responde `no-store`, pero eso no elimina esas otras fugas.

## Ejecutar localmente

Necesitás Node.js 22.13 o posterior dentro de la serie 22. Node marca `node:sqlite` como experimental. No se necesitan cuentas reales para crear una solicitud.

Terminal 1, desde el repositorio:

```sh
cd backend
npm ci
# Generar solo para esta sesión local. No lo publiques ni lo incluyas en el frontend.
export BALSEPAY_API_KEY="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
# El panel de creación requiere BALSEPAY_IDEMPOTENCY_SECRET estable; ver sección «Idempotencia».
# Cargalo desde un gestor de secretos antes de iniciar. No lo regeneres en cada inicio.
node src/index.js &
API_PID=$!
```

En esa misma terminal, con el servidor iniciado, crear una solicitud de ejemplo:

```sh
curl -sS http://127.0.0.1:8787/api/v1/payment-intents \
  -H "Authorization: Bearer $BALSEPAY_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"destination":"GCALNQQBXAPZ2WIRSDDBMSTAKCUH5SG6U76YBFLQLIXJTF7FE5AX7AOO","amount":"1.5","description":"Ejemplo Testnet"}'
```

La dirección de ejemplo es solo dato de formato: no se verificó que esté activada o controlada por alguien. No envíes fondos a esa dirección. Copiá `checkoutPath` de la respuesta y añadilo al origen mostrado por Vite.

Terminal 2:

```sh
cd frontend
npm ci
npm run dev
```

Abrí la URL de Vite seguida de la ruta devuelta (`/?checkout=…`). El servidor de desarrollo hace proxy de `/api` al servidor local en el puerto 8787; el navegador usa una URL relativa, no `localhost` para llamar directamente al backend. Para detener el servidor API, usá `kill "$API_PID"` en la terminal 1.

Variables opcionales del backend: `HOST` (por defecto `127.0.0.1`), `PORT` (por defecto `8787`) y `BALSEPAY_DB_PATH` (por defecto `backend/data/balsepay.sqlite`, relativo al directorio de ejecución). `BALSEPAY_API_PROXY` puede cambiar el destino del proxy **de desarrollo** de Vite; no se expone al navegador. Para alojar frontend y API fuera de desarrollo hace falta configurar un proxy inverso que enrute `/api/` al backend bajo el mismo origen. El servicio API no sirve por sí mismo el frontend. El despliegue estático existente no incorpora automáticamente el backend.

## Contrato mínimo

- `POST /api/v1/payment-intents`: `Authorization: Bearer …`, `Content-Type: application/json`; body `{ "destination": "G…", "amount": "1.5", "description": "opcional" }`. Devuelve 201 con `checkoutPath` y `checkout`. Admite el encabezado opcional `Idempotency-Key` (ver abajo); sin él, la creación heredada no es idempotente. Solo acepta campos documentados y un body de hasta 4096 bytes.
- `GET /api/v1/checkouts/{token}`: lectura pública por token no adivinable; devuelve `unverified`, `expired`, `verified` o `review_required` y, si corresponde, evidencia. No devuelve la clave Bearer.
- `POST /api/v1/checkouts/{token}/verify`: requiere Bearer y body `{"transactionHash":"…"}`. Consulta Horizon Testnet y guarda evidencia solo si verifica todos los criterios descritos abajo. El mismo hash para la misma solicitud es idempotente; otro hash o el mismo hash/operación ya usado por otra solicitud devuelve 409.
- `401` para autenticación inválida, `400` para datos inválidos, `415` para content type distinto de JSON, `422` si la transacción no se encontró o no coincide, `503` si Horizon no puede responder de forma segura y `500` para errores internos. Respuestas sin caché. Un fallo no cambia el estado a verificado.

Los tests no necesitan red Stellar:

```sh
cd backend && npm test
cd ../frontend && npm test && npm run build
```

## Idempotencia y recuperación de solicitudes

La web requiere configurar `BALSEPAY_IDEMPOTENCY_SECRET`: 32 bytes aleatorios codificados como 64 caracteres hexadecimales minúsculos. Generá el valor **una sola vez** con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`, guardalo en un gestor de secretos y cargalo como variable de entorno en cada inicio e instancia. No lo publiques, envíes al navegador ni lo pegues en el chat. Proteger tanto este secreto como los backups de SQLite es esencial. Sin él, el servidor arranca pero los POST con idempotencia, incluido el formulario web, devuelven 503 sin crear una solicitud. Un valor mal formado impide el inicio.

El cliente genera y conserva un UUIDv4 aleatorio en `Idempotency-Key` antes de enviar `POST /api/v1/payment-intents`. El primer POST válido devuelve 201 y `Idempotency-Replayed: false`; repetir **la misma clave y datos normalizados bajo el mismo comercio** devuelve 200, `Idempotency-Replayed: true` y el mismo enlace, con el estado actual del checkout. Cambiar destino, monto o descripción con la misma clave devuelve 409. El ámbito es el comercio, no la clave individual: otra clave activa de ese mismo comercio puede recuperar la operación; administrador y otros comercios están aislados. El endpoint autenticado `GET /api/v1/auth-context` informa `scope` para evitar recuperar con el ámbito equivocado. Las solicitudes sin el encabezado mantienen el comportamiento anterior **sin idempotencia**.

El identificador se guarda como hash y se deriva el token de checkout con HMAC del secreto y ámbito; SQLite no contiene el token ni la clave original de idempotencia. La inserción de la solicitud, checkpoint y registro de idempotencia es transaccional. Un reintento tras reiniciar requiere el mismo secreto y una copia íntegra de la base. Si se pierde o cambia el secreto, un reintento existente devuelve 503 y no crea otra solicitud; no hay rotación automática ni recuperación sin el secreto anterior. Restaurar una copia antigua que no contenga la operación también puede permitir duplicados: reconciliá antes de reintentar. Los registros de idempotencia no se purgan automáticamente. Esta función no protege otros endpoints ni convierte el sistema en apto para producción.

En el panel, la solicitud pendiente, su identificador y ámbito se conservan en `sessionStorage` **antes** del envío. No se guarda allí la clave API ni el enlace de checkout. Si se corta la respuesta o se recarga la página, volvé a autenticarte con una clave del mismo ámbito y elegí «Reintentar y recuperar». Guardá el enlace y elegí «Ya lo guardé» para borrar la recuperación. Los datos y el identificador pueden ser sensibles; scripts, extensiones o quien acceda a la pestaña pueden leerlos. Al cerrar la pestaña, borrar sus datos, perder la base o descartar la recuperación puede perderse esta posibilidad; no se garantiza ante esas situaciones. No utilices un navegador compartido. Si `sessionStorage` no funciona, el panel no envía la solicitud. El alta de comercios y emisión de claves continúan sin idempotencia.

## Vencimiento y pagos para revisión (experimental)

Las solicitudes **nuevas** vencen 30 minutos después de su creación, según el reloj del servidor; las creadas antes de esta migración conservan `expiresAt: null` y no vencen automáticamente. Un reintento idempotente conserva el vencimiento original. El checkout muestra `expired` cuando vence sin verificación y oculta el QR y el botón. La página abierta también se actualiza según el reloj local, que puede estar desajustado: mantené sincronizados ambos relojes. Una URI o QR copiado antes de vencer puede seguir utilizándose en Stellar; no se puede impedir un pago on-chain desde la web. El enlace privado continúa permitiendo lectura tras el vencimiento.

La verificación manual y el detector siguen aceptando evidencia que coincida después del vencimiento para no perderla. Cuando el servidor verifica **en o después** del vencimiento, devuelve `review_required`, guarda hash y evidencia, **no crea el webhook normal** y requiere conciliación manual. Esto mide el instante de verificación, no el del pago: incluso un pago a tiempo puede requerir revisión si Horizon se consultó tarde. Antes del vencimiento, la verificación devuelve `verified` y crea el webhook habitual. No liberar bienes automáticamente ante un estado de revisión. El administrador o comercio puede consultar `GET /api/v1/review-required` con su Bearer; admite `?before=CURSOR`, devuelve hasta 25 pagos, `nextCursor` y no expone tokens de checkout. La lista también está disponible en el panel. **No hay mecanismo de cierre, devolución automática ni resolución de revisiones**: conservá un proceso manual privado y reconciliá con Horizon. Un fallo de reloj, proveedor o infraestructura puede invalidar el criterio; no usar con fondos reales.

La migración agrega columnas SQLite sin asignar un vencimiento a registros anteriores. Antes de actualizar, detené todos los procesos antiguos y respaldá la base. Actualizá frontend y backend juntos: versiones antiguas no conocen los nuevos estados ni la regla de revisión y no deben compartir la base ni servir checkouts nuevos. Un rollback o restauración de respaldo antiguo puede perder solicitudes y clasificaciones; reconciliá antes de reintentar y no hagas downgrade del backend sobre la base sin plan de migración.

## Verificación manual de un pago de Testnet

Esta función consulta exclusivamente `https://horizon-testnet.stellar.org` y comprueba su passphrase. Busca el hash suministrado y exige transacción exitosa, ledger válido, memo de texto exacto y una operación `payment` de XLM nativo con destinatario y monto exactos. Rechaza direcciones muxed como destino, operaciones duplicadas o incompletas, path payments, pagos parciales, otros activos y Mainnet. Un hash o ID de operación solo se puede asociar a una solicitud; el memo también es único en la base. No firma ni envía transacciones.

Para una prueba **real**, primero necesitás una cuenta Testnet propia y una transacción que cumpla esas condiciones. No envíes secretos o frases de recuperación al chat. En la terminal local donde estén `BALSEPAY_API_KEY`, el token de checkout y un hash real de Testnet, ejecutá:

```sh
curl -sS -X POST "http://127.0.0.1:8787/api/v1/checkouts/$CHECKOUT_TOKEN/verify" \
  -H "Authorization: Bearer $BALSEPAY_API_KEY" \
  -H 'Content-Type: application/json' \
  -d "{\"transactionHash\":\"$TESTNET_TX_HASH\"}"
```

`CHECKOUT_TOKEN` se obtiene de `checkoutPath`; `TESTNET_TX_HASH` debe ser el hash real devuelto por la wallet o explorador. Nunca inventes uno como evidencia. Si Horizon no es accesible o los datos no coinciden, no se verifica. La operación devuelve `verified` con hash, ID de operación, ledger y hora de consulta solo si el proveedor devuelve una coincidencia. El checkout puede actualizarse con el botón correspondiente.

**Límites:** este resultado confía en Horizon Testnet y es una captura histórica, no una prueba criptográfica independiente. Testnet puede reiniciarse. Una repetición del mismo hash para la misma solicitud devuelve el resultado guardado sin consultar Horizon nuevamente. El detector opcional no ofrece actualización en tiempo real ni soporte de varios pagos; un fallo de consulta no demuestra que el pago no exista. Hacé backup de SQLite antes de actualizar: la migración añade columnas e índices; si existen memos duplicados, falla sin modificar esos registros y requiere revisión manual.

## Comercios y claves API experimentales

`BALSEPAY_API_KEY` continúa siendo la **clave administradora global**: puede ver y operar todos los comercios, incluso solicitudes antiguas. Un administrador de confianza puede crear un comercio y emitir varias claves `bpt_…` de Testnet. Son 32 bytes aleatorios; SQLite almacena solo su hash SHA-256. La clave completa se devuelve **una sola vez** al crearla. Las solicitudes creadas con una clave de comercio quedan asociadas a ese comercio. No se puede recuperar una clave perdida; creá otra y revocá la anterior. Es posible mantener dos activas durante una rotación.

En el panel `/?operations=webhooks`, ingresá la clave administradora, consultá los eventos y elegí «Cargar comercios». Se pueden crear comercios, emitir y revocar claves. Las claves se muestran una sola vez y no se guardan deliberadamente en `localStorage`; extensiones, herramientas de red y otros programas aún podrían capturarlas. Nunca pongas claves en la URL, frontend público, logs o este chat.

También podés usar la API con `Authorization: Bearer $BALSEPAY_API_KEY`:

- `POST /api/v1/merchants`, JSON `{"name":"Comercio de prueba"}`: crea comercio y devuelve ID.
- `GET /api/v1/merchants`: lista los 100 más recientes, sin paginación.
- `POST /api/v1/merchants/{merchantId}/keys`: cuerpo vacío; devuelve `id`, `key` y `createdAt`. Solo esta respuesta contiene el secreto.
- `GET /api/v1/merchants/{merchantId}/keys`: metadatos de hasta 100 claves, activas o revocadas, sin secretos ni paginación.
- `DELETE /api/v1/merchants/{merchantId}/keys/{keyId}`: cuerpo vacío; revoca la clave. Repetirlo para la misma clave ya revocada devuelve `revoked`.

Estos endpoints son solo para el administrador (una clave de comercio recibe `403`). El comercio usa su propia clave Bearer para crear solicitudes, verificar sus checkouts, consultar sus eventos y estadísticas del detector o programar reenvíos. No puede usar esa clave para ver o verificar solicitudes ni consultar/reintentar eventos de otros comercios. La lectura pública de checkout sigue siendo una **capacidad por enlace**: cualquiera que tenga el token puede ver esa solicitud. No lo compartas salvo con el destinatario. Los checkouts anteriores y los creados por la clave administradora permanecen en el espacio heredado de administración y no se asignan automáticamente a un comercio.

La revocación impide nuevas autorizaciones, no cancela solicitudes ya autorizadas en curso. El alta y la emisión no son idempotentes: si se pierde la respuesta, revisá el listado antes de reintentar; si una clave pudo crearse sin mostrarse, revocá la clave desconocida. Hacé backup de SQLite antes de migrar; migración y tablas nuevas conservan los datos anteriores.

**Aislamiento incompleto:** los webhooks tienen configuración independiente por comercio, pero el operador controla todas las rutas, el administrador ve todos los datos y la detección comparte procesos y recursos. No hay usuarios, sesiones, roles, límites por comercio, auditoría completa ni controles suficientes frente a ataques. No ofrecerlo como servicio multi-tenant ni utilizarlo para fondos reales.

## Detección automática experimental

Se puede habilitar únicamente en Testnet antes de iniciar la API:

```sh
export BALSEPAY_AUTO_DETECT=1
```

Por defecto está desactivado (`0`); otros valores impiden iniciar el servicio. Con `1`, un proceso en la misma API consulta Horizon Testnet. Recorre transacciones de cada cuenta de destino de las solicitudes pendientes, desde el cursor `0`, en páginas de hasta 10. No sigue URLs proporcionadas por Horizon y comprueba la passphrase. Un memo coincidente solo es un **candidato**: se vuelve a consultar el hash y las operaciones y se aplican exactamente las verificaciones de red, éxito, memo, destino, monto y XLM del flujo manual. La verificación y el evento de webhook se guardan en la misma transacción SQLite.

El cursor por solicitud se persiste y una página no avanza si falla la consulta, la respuesta está incompleta o un detalle listado todavía no está disponible. Los bloqueos de trabajo vencen tras 10 minutos; una caída puede retrasar la recuperación. Páginas llenas se programan con una espera mínima de 5 segundos y una página vacía/incompleta o un error, 30 segundos. El proceso atiende como máximo una solicitud por iteración; con muchas solicitudes, historial extenso, límites de Horizon o red intermitente puede tardar mucho. No hay garantía de detección ni de latencia. El resultado sigue dependiendo de un solo Horizon, sin prueba criptográfica independiente.

Las cuentas inexistentes o las respuestas no verificables se reintentan sin marcar pagos como verificados. Las solicitudes ya verificadas no se vuelven a analizar. Los checkouts anteriores pendientes reciben un cursor inicial durante la migración. **Testnet puede reiniciarse o perder historial:** un cursor antiguo puede dejar de ser válido o no alcanzar pagos nuevos; no se detecta el reinicio de red ni se reinician cursores automáticamente. Tras un reinicio de Testnet, usá una base nueva para solicitudes nuevas, respaldá y revisá la anterior y reconciliá manualmente; no supongas que se conservaron pagos o eventos. No se deben reciclar bases Testnet como registros financieros de producción.

`GET /api/v1/detector` requiere Bearer y devuelve si el proceso está configurado como habilitado y la cantidad de solicitudes pendientes, consultadas y con error en su último intento. El panel de operaciones muestra estos datos. **Habilitado no significa sano ni al día**. La interfaz de checkout no se actualiza en tiempo real: usá «Actualizar estado». La verificación manual sigue disponible. Todas las pruebas automatizadas del detector usan respuestas sintéticas; falta probar con una cuenta y transacción Testnet reales.

## Webhook de verificación (prototipo Testnet)

Al verificar una solicitud por primera vez, el backend inserta en la misma transacción SQLite un evento `payment.verified` en una cola persistente; si falla la inserción, tampoco guarda la verificación. La repetición idempotente no crea otro evento. Los pagos ya verificados **antes de instalar esta versión** no generan eventos retroactivos. La cola se crea aun si no hay receptor configurado.

Para entregar eventos del **ámbito heredado del administrador** (checkouts creados con esa clave o antes de los comercios), configurá **antes de iniciar la API** las dos variables:

```sh
export BALSEPAY_WEBHOOK_URL='https://tu-receptor-controlado.example/webhook'
export BALSEPAY_WEBHOOK_SECRET="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
```

### Destinos separados por comercio

El operador debe crear previamente cada comercio y obtener su ID desde el panel o `GET /api/v1/merchants`. Configurá `BALSEPAY_MERCHANT_WEBHOOKS` como un array JSON de hasta 1000 objetos, con exactamente `merchantId`, `url` y `secret`, antes de iniciar el backend. Ejemplo de **estructura** (reemplazá todos los valores por los tuyos):

```json
[{"merchantId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","url":"https://receptor.example/webhook","secret":"REEMPLAZAR_POR_SECRETO_ALEATORIO_UNICO"}]
```

Inyectá esta variable mediante un gestor de secretos confiable; no la publiques, envíes al frontend, pegues en el chat o incluyas en un archivo versionado. Una opción local es leer el JSON de un archivo protegido con `chmod 600` y fuera del repositorio: `export BALSEPAY_MERCHANT_WEBHOOKS="$(cat /ruta/segura/webhooks.json)"`. Las variables de entorno también pueden quedar expuestas a administradores del sistema, procesos, volcados o diagnósticos. Generá un secreto diferente y aleatorio de al menos 32 bytes sin espacios para cada comercio y entregalo por canal seguro a su receptor. El backend rechaza IDs duplicados o desconocidos, URLs inválidas, campos extra y secretos inválidos al iniciar. La configuración no se expone ni edita desde la API o el panel; para cambiarla hay que reiniciar.

**Cambio de comportamiento al actualizar:** el receptor heredado ya no recibe eventos de comercios, tampoco los pendientes de versiones anteriores. Un evento de comercio sin ruta configurada queda pendiente, sin intentos y sin bloquear otros eventos; se enviará cuando exista su ruta y el worker esté activo. Eventos sin comercio solo van al receptor heredado si está configurado. No hay fallback entre comercios ni al receptor heredado. Si se cambia una ruta, los eventos pendientes se enviarán a la nueva URL con el nuevo secreto. Antes de cambiarla, detené y verificá que todos los procesos antiguos hayan terminado, revisá el receptor y planeá la rotación: un envío en curso ya puede haber llegado al receptor anterior. No hay coordinación automática de rotación ni actualización en caliente. Copiá y verificá los IDs cuidadosamente: un error de configuración por el operador puede entregar datos al receptor equivocado. No asignar secretos ni receptores compartidos si se requiere separación.

### Entrega y verificación

Reemplazá la URL por tu receptor HTTPS con certificado válido; guardá el secreto por un canal seguro y configurá el mismo valor en el receptor. No compartas el secreto ni lo incluyas en el frontend. La URL debe provenir exclusivamente del administrador de confianza, sin credenciales ni fragmento. No se aceptan redirecciones. **Mitigación experimental SSRF:** el transporte exige nombres HTTPS públicos en puerto 443, rechaza IP literales y respuestas DNS con direcciones no públicas o mixtas, fija la IP aprobada al socket y mantiene validación TLS del nombre; no sigue redirecciones. No sustituye firewall de salida, segmentación, revisión de rangos especiales ni auditoría independiente. Requiere certificados válidos y bloquea receptores privados, direcciones IP literales y puertos alternativos. Restringí la configuración y la salida de red. El proceso saliente entrega un evento aproximadamente cada cinco segundos; solo HTTP 2xx se considera aceptado. Fallos de red, redirecciones y otros estados se reintentan con espera exponencial (5 segundos hasta 1 hora), mientras el proceso y la base de datos estén disponibles. El envío tiene un timeout de 10 segundos. No hay caducidad ni límite de intentos.

Cada solicitud POST lleva `Content-Type: application/json`, `X-BalsePay-Event-Id`, `X-BalsePay-Timestamp` (segundos Unix) y `X-BalsePay-Signature` con el formato `v1=<hex>`. La firma es HMAC-SHA256 sobre los **bytes exactos** de `timestamp + "." + body` usando el secreto configurado. Ejemplo de estructura del body (los valores son ilustrativos, no evidencia de red):

```json
{"id":"id-del-evento","type":"payment.verified","createdAt":"2026-01-01T00:00:00.000Z","network":"testnet","data":{"memo":"memo-de-la-solicitud","destination":"G…","amount":"1.0000000","asset":"XLM","transactionHash":"hash-real-al-verificar","operationId":"id-de-operacion","ledger":123,"verifiedAt":"2026-01-01T00:00:00.000Z"}}
```

El receptor debe conservar el body crudo, comprobar el formato del timestamp y una ventana corta frente a su reloj, calcular el HMAC antes de procesar y comparar en tiempo constante, y comprobar que el encabezado de ID coincide con el `id` firmado en el JSON. Debe registrar el ID y aplicar sus efectos de forma idempotente y transaccional **antes** de devolver 2xx. Un timestamp nuevo se firma en cada intento, pero el body y el ID son estables. Un 2xx perdido o una caída pueden causar duplicados: la entrega es **al menos una vez**, no exactamente una vez. Una respuesta 2xx solo indica que el receptor la aceptó, no demuestra qué hizo después.

Los eventos incluyen datos de pago, pero no el token de checkout ni la API key. Proteger receptor, tráfico, secretos, backups y base SQLite. La cola y el historial no se purgan automáticamente, por lo que crecen sin límite. Cada ruta tiene su URL y secreto configurados por el operador; el receptor heredado solo recibe eventos sin comercio. Al cambiar una ruta, los eventos pendientes usan la configuración nueva; planificá el cambio y retené el secreto anterior durante el período necesario. No hay cola de fallos definitiva, rotación coordinada ni garantías de disponibilidad. Los tests usan evidencia sintética; una entrega HTTPS local de prueba no es evidencia de un pago real.

## Panel de entregas y endpoints de operación

Con el frontend y backend locales iniciados como se indica arriba, abrí `http://localhost:5173/?operations=webhooks` (o el puerto que informe Vite). También hay un enlace desde Developer Hub. Ingresá la **clave API**, no la clave privada Stellar ni el secreto HMAC. Con una clave de comercio podés crear y verificar solicitudes para ese comercio; con la clave administradora las solicitudes quedan en el ámbito heredado, no en un comercio seleccionado. El panel usa rutas relativas y requiere que `/api` llegue al backend del mismo origen. La web estática anterior en Vercel no incluye este backend ni habilita automáticamente el panel.

### Crear y verificar desde la web

1. En el centro de operaciones, ingresá la clave de comercio y elegí «Consultar eventos». En «Crear y verificar checkout», ingresá una cuenta Stellar G propia de Testnet, monto positivo XLM y descripción opcional. La dirección debe estar controlada por el destinatario; la validación de formato no demuestra propiedad ni existencia de la cuenta.
2. Elegí «Crear solicitud Testnet» una sola vez. Copiá y guardá el enlace privado mostrado; se puede abrir para ver el checkout con monto, memo y QR. El enlace permite leer los datos incluso después del vencimiento; las solicitudes nuevas vencen a los 30 minutos y las anteriores pueden no vencer. No se almacena en `localStorage`, pero puede quedar en historial, portapapeles, extensiones o registros. No pegues el enlace en el chat.
3. Para comprobar un pago de Testnet, ingresá el enlace de tu instalación y el hash real de la transacción, y seleccioná «Consultar y verificar». El servidor consulta Horizon con los criterios del apartado anterior; solo tras una respuesta válida se muestra evidencia. El checkout requiere «Actualizar estado». También se puede pegar el enlace de una solicitud anterior de la misma instalación. El navegador no firma ni envía la transacción al crear o verificar.
4. Si se pierde la respuesta, conservá la pestaña y usá «Reintentar y recuperar» con una clave del mismo ámbito. La recuperación depende del `sessionStorage`, la base y el secreto estable como se explica arriba. Si se descartó o perdió esa información, no hay recuperación desde el panel y una nueva solicitud puede duplicar la anterior. Un estado incierto de verificación tampoco es prueba de que no exista el pago.

La clave se mantiene en el estado de la página, no se guarda deliberadamente en `localStorage` ni en la URL; herramientas de desarrollo, extensiones, malware, scripts de terceros, proxies o logs aún pueden exponerla. Al salir o recargar se pierde el estado de la página. Solo se habilita el formulario en HTTPS o HTTP de localhost. **La clave administradora da acceso completo a la API**; las claves de comercio limitan consultas autenticadas a sus propios datos, pero el panel no es un sistema de usuarios. No lo publiques para uso real.

- `GET /api/v1/webhook-events`: requiere Bearer; devuelve hasta 25 eventos, con `nextCursor` para `?before=…`.
- `GET /api/v1/webhook-events/{id}`: devuelve evento y hasta 50 intentos recientes. Los intentos sin conclusión registrada pueden corresponder a una caída o a una entrega cuyo resultado es desconocido.
- `POST /api/v1/webhook-events/{id}/retry`: cuerpo vacío, requiere Bearer. Programa el evento existente, incluso si ya obtuvo 2xx; el receptor puede recibirlo otra vez. Devuelve `202` si se programó, `409` si hay una entrega con lease activo y `404` si no existe. No permite modificar la URL ni enviar una carga arbitraria. Programar no confirma la entrega y requiere el worker configurado y activo.

Los eventos anteriores se conservan tras la migración; los intentos anteriores a esta versión no tienen detalle retroactivo. El historial registra hora, estado HTTP y resultado, no respuestas ni secretos; no dispone de purga automática, auditoría completa, ni configuración de destinatarios desde el panel. El evento y sus datos son sensibles. Antes de actualizar hacé un backup de SQLite.

## Antes de cualquier uso real

No hay autenticación de usuarios, roles, revocación de enlaces, resolución de revisiones, rate limiting, monitoreo operativo fiable, detección de pagos parciales, auditoría ni recuperación operativa. Los webhooks requieren destinos configurados por un operador de confianza y no son un servicio de producción. Las claves de comercio son experimentales y no ofrecen todas las garantías de un sistema multi-tenant de producción. Faltan HTTPS y controles de proxy/almacenamiento, revisión de seguridad, gestión operativa y contraste independiente y pruebas adicionales de integración Testnet. SQLite local no es almacenamiento duradero garantizado en entornos serverless como Vercel. No habilitar Mainnet ni producción con esta fase.

## Copia consistente de SQLite

Para preparar una copia local mientras la API está funcionando o detenida, utilizá el mecanismo de backup de SQLite, que incluye los cambios confirmados en WAL. Nunca copies solamente el archivo principal con el servidor activo:

```sh
cd backend
npm run backup -- ./data/balsepay.sqlite /ruta/privada/balsepay-copia.sqlite
```

La carpeta de destino debe existir; el comando no reemplaza archivos, reserva la copia con permisos privados y ejecuta `PRAGMA quick_check`. No cifra el archivo: guardalo fuera de directorios públicos, cifralo y probá su restauración por separado. Conservá también el `BALSEPAY_IDEMPOTENCY_SECRET` original en un gestor de secretos distinto; sin él no se recuperan enlaces idempotentes. Al restaurar, detené todos los procesos que usan la base y seguí las precauciones de la sección de idempotencia: una copia antigua puede omitir operaciones y permitir duplicados. La comprobación no garantiza integridad de negocio ni una restauración sin pérdida.
