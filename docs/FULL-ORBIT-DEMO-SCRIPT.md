# Guion de demo punta a punta — 120 segundos

**El MP4 del repositorio dura aproximadamente 1:27. Es un corte visual narrado con una tarjeta de evidencia histórica; no es una grabación continua de Freighter ni evidencia de una transferencia de esta sesión.** La tarjeta identifica el hash como histórico y aportado por el operador. No presentar el clip como una sesión real.

## Corte recomendado de 60–90 segundos

Esta es una pauta para **una futura captura continua nueva**, no un video ya grabado. El MP4 actual es un corte visual narrado; no es evidencia de una sesión real ni de un pago ejecutado durante su edición. No incluir escrow como “funcionando”: no hay un ciclo on-chain de Vault demostrado.

| Tiempo | Pantalla / mensaje |
| --- | --- |
| 0:00–0:10 | Problema concreto: repartir pagos pequeños entre varias personas implica revisar filas y evitar errores de copia. Presentarlo como caso posible, no como cliente/mercado validado. |
| 0:10–0:30 | En BalsePay seleccionar Testnet, preparar dos destinatarios de prueba y mostrar importes, activo y memo. |
| 0:30–0:45 | Revisar red, destinos, montos y comisión; abrir Freighter y aprobar explícitamente. No mostrar secretos ni Mainnet. |
| 0:45–1:05 | Mostrar el hash real recién obtenido, abrirlo en Stellar Expert Testnet y comprobar estado y operaciones. Si no confirma, decirlo y detenerse. |
| 1:05–1:20 | Mostrar el recibo/consulta pública por hash; dejar claro que la trazabilidad acredita datos de red, no el propósito comercial. |
| 1:20–1:30 | Cierre: “Prototipo de Testnet con pruebas automatizadas aprobadas y evidencia histórica documentada; Mainnet queda bloqueada hasta auditoría independiente, controles operativos y validación integral. El Vault está desplegado, pero timelock/escrow no están demostrados end-to-end.” |

Si la grabación nueva no se realiza, no publicar este guion como video ni presentarlo como ejecución observada. Usar el MP4 actual solo con la etiqueta de recorrido ilustrado.

## Antes de grabar

- Levantar el frontend y el backend con la configuración documentada en `README.md` y `backend/README.md`. Usar una base SQLite persistente y comprobar que el panel de comunidad lee/escribe en ese servicio.
- Tener Freighter instalado, wallet de prueba financiada en Stellar Testnet y Testnet seleccionado tanto en la app como en Freighter. Friendbot puede estar sujeto a disponibilidad, límites y latencia. Nunca mostrar seed phrases, claves privadas, API keys, saldos privados ni Mainnet.
- Usar un apodo disponible; redactar un mensaje breve de coordinación sin datos personales. El chat es público y sincroniza cada 8 s: no es cifrado ni realtime.
- Preparar una transacción Testnet pequeña con destinatarios de prueba. Durante la grabación, aprobar explícitamente en Freighter y guardar el hash nuevo que resulte. **No rellenar la ficha con anticipación ni reutilizar un hash histórico como si acabara de ocurrir.** Si el pago no se confirma, mostrar el estado real y no afirmar éxito.
- Hash histórico ya verificado, solo como referencia separada si el pago nuevo no se usa como evidencia del guion: `b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df` — [Stellar Expert Testnet](https://stellar.expert/explorer/testnet/tx/b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df). Ese registro histórico informa tres pagos XLM en ledger `6459921`; no es una transacción nueva de la grabación.

## Guion de voz y pantalla

| Tiempo | Qué mostrar | Narración sugerida |
| --- | --- | --- |
| 0:00–0:08 | Inicio del panel; Testnet visible | “BalsePay ayuda a preparar pagos en Stellar y deja la aprobación en manos de la persona, desde su wallet.” |
| 0:08–0:26 | Comunidad abierta; escribir un apodo único y guardarlo. Mostrar el texto de firma y aceptar en Freighter. | “Primero registro un apodo. El backend entrega un nonce de un solo uso y verifica una firma SEP-53 de esta wallet; no se comparte una API key ni una clave privada.” |
| 0:26–0:39 | Escribir un mensaje de coordinación inocuo y breve; firmarlo en Freighter; mostrarlo en la lista tras refresco o siguiente sondeo. | “Publico una nota de coordinación firmada. El feed se comparte mediante SQLite y se consulta periódicamente cada ocho segundos; no es chat en tiempo real y los mensajes son públicos.” |
| 0:39–0:52 | **1. Preparar:** seleccionar Testnet y activo; ingresar destinatarios e importes pequeños. | “En Preparar agrego los destinatarios y las cantidades de prueba.” |
| 0:52–1:04 | **2. Revisar:** mostrar red, activo, destino, cantidad, memo/comisión y resumen del lote. | “En Revisar verifico cada detalle y el resumen antes de abrir la wallet.” |
| 1:04–1:17 | **3. Aprobar:** mostrar solicitud Freighter; leer cuenta y red; aprobar en la extensión. | “En Aprobar, Freighter muestra la operación. Confirmo la cuenta, Testnet y los pagos antes de firmar.” |
| 1:17–1:38 | **4. Verificar:** resultado en la app, hash real de esta captura y Stellar Expert Testnet con estado/operaciones. | “En Verificar, la app muestra el hash de esta ejecución. Lo abro en Stellar Expert Testnet y compruebo el estado y las operaciones; una solicitud o un mensaje no prueban liquidación.” |
| 1:38–1:51 | Cerrar sesión en BalsePay; mostrar pantalla desconectada. Si se demuestra reconexión, pulsar y completar solicitud en Freighter. | “Cerrar sesión borra el estado local y la caché de la última cuenta en BalsePay. No revoca el permiso de la extensión; reconectar requiere una acción explícita en Freighter.” |
| 1:51–2:00 | Aviso de límites | “BalsePay es un prototipo de Testnet con pruebas automatizadas aprobadas y evidencia on-chain histórica documentada. Mainnet sigue bloqueada hasta completar auditoría independiente, controles operativos y validación integral. El Vault está desplegado en Testnet, pero no se ha demostrado el ciclo funcional timelock/escrow.” |

## Registro de la ejecución nueva (completar solo después de grabar)

- Hash capturado durante esta demo:
- URL Stellar Expert Testnet:
- Estado mostrado por el explorador:
- Ledger:
- Operaciones verificadas:
- ¿La prueba corresponde a esta grabación? Sí / No
- Incidentes o estados incompletos que se narraron con transparencia:

## Publicación

- Revisa el video completo y el audio antes de publicarlo. Añade subtítulos revisados si corresponde.
- No publiques un hash, duración, resultado ni URL que no se haya comprobado. Mantén separado cualquier hash histórico del pago de la grabación.
- Si no se pudo grabar un pago nuevo confirmado, el guion debe decirlo claramente; puede mostrarse la evidencia histórica etiquetada como previa, pero no atribuirla a la sesión.
