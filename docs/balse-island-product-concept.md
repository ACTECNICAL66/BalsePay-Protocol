# Balse Orbit — concepto de panel flotante Stellar

**Estado:** propuesta de producto y UX (no implementada)  
**Producto:** Balse / BalsePay  
**Plataforma inicial recomendada:** extensión Chromium + panel lateral; luego app de escritorio Tauri.  
**Principio de seguridad:** la IA explica y organiza; las reglas deterministas validan y la persona autoriza cada operación.

## 1. Idea de producto

**Balse Orbit** es un centro de pagos Stellar pequeño, persistente y contextual: una “isla” colapsada muestra lo urgente; al expandirla aparece un panel de operaciones. Su objetivo no es reemplazar BalsePay ni una wallet, sino dar acceso rápido a actividad, solicitudes de cobro, contactos y acciones preparadas para firmar.

### Naming

- **Balse Orbit** — recomendado: evoca Stellar, actividad continua y un centro que orbita al usuario; sirve para consumidor y comercio.
- **Balse Pulse** — más comercial: estado de pagos, cobros y alertas en vivo.
- **Balse Dock** — más técnico/productivo: utilidad acoplada al escritorio o navegador.

Mantendría “Balse” como marca maestra; el nombre se puede presentar como **Balse Orbit by BalsePay**.

## 2. Comportamiento Dynamic Island

### Colapsado: una mirada, ninguna sorpresa

Una cápsula flotante compacta, con fondo translúcido, borde fino y sombra suave. Evitar tapar contenido, respetar el área segura de ventanas y permitir arrastrar, fijar, ocultar o desactivar.

Contenido rotativo pero no intrusivo:

1. **Estado de red:** Stellar Mainnet/Testnet claramente rotulado, conexión Horizon y hora de última actualización. No usar un punto verde si los datos están desactualizados.
2. **Actividad reciente:** “Cobro detectado · 12.00 XLM · hace 4 s” con estado *detectado*, *confirmado* o *requiere revisión*. El aviso distingue observación de Horizon de liquidación verificada por el backend.
3. **Balance rápido:** XLM y activos de confianza elegidos por el usuario; valor fiat solo si la cotización tiene fuente y hora. No mostrar fondos testnet como dinero real.
4. **Acción contextual:** si se crea un pago, mostrar progreso de firma/envío/confirmación y acceso al hash; si no, mostrar “Crear cobro”.
5. **Privacidad:** ocultar saldo y cantidades en modo presentación/compartir pantalla; bloqueo rápido y timeout configurable.

La isla no debería “hacer operaciones” al recibir una notificación. Pulsar una actividad abre detalles; solo botones explícitos muestran una intención y llevan a firma.

### Expandido: consola de control

Al pulsar o expandir con gesto, la cápsula se convierte en una tarjeta ancha con transición de 180–260 ms, resorte sutil y reducción de movimiento compatible con `prefers-reduced-motion`. Oscurece/blur detrás solo dentro de la ventana propia; en una extensión no se debe desenfocar ni manipular páginas ajenas.

**Estructura sugerida:**

- **Header:** marca, perfil/cuenta abreviada, selector de red siempre visible, conexión, bloqueo y engranaje.
- **Resumen:** balances por activo, fiat indicativo con timestamp, tarifa estimada y actividad del día.
- **Acciones rápidas:** `Enviar`, `Solicitar`, `Escanear QR`, `Contactos`; `Convertir` se presenta aparte y con cotización/impacto antes de firmar.
- **Feed:** pagos entrantes/salientes en tiempo real, filtros por cuenta, activo y estado; estados neutrales para operaciones no verificadas.
- **Panel contextual:** al seleccionar un pago, muestra memo, destino completo, activo + issuer, red, ledger/hash y recibo verificable.
- **Asistente local:** campo de lenguaje natural, ejemplos de consulta, etiqueta “procesado en este dispositivo” cuando aplique, botón para borrar contexto.

Glassmorphism funcional, no decorativo: contraste AA como objetivo, textos no menores a 12–13 px en escritorio, opacidad adaptable a temas, superficies sólidas de respaldo si `backdrop-filter` falla y foco de teclado visible.

## 3. Flujos Stellar y Balse

### Enviar

1. Elegir cuenta y red explícitamente.
2. Destino por dirección, contacto, QR o URI SEP-7.
3. Validar formato y consultar cuenta/activos requeridos en Horizon; para activos clásicos verificar código + issuer exactos y trustline del receptor.
4. Mostrar resumen inmutable: origen, destino completo, activo/emisor, cantidad exacta, memo, tarifa y red.
5. Simular/preflight, alertar sobre cuenta inexistente, trustline, memo requerido si aplica y cambio de cotización.
6. La wallet firma. Balse nunca almacena secret keys ni firma silenciosamente.
7. Guardar hash de recuperación antes de submit y comprobar resultado por Horizon/RPC. Si se pierde conexión, no sugerir reenvío automático.

### Recibir / enlaces de cobro

Crear una solicitud con importe opcional, activo, memo/ID único, vencimiento y descripción comercial. Ofrecer URL de checkout Balse, QR SEP-7 estándar, descarga BalseKit y botón copiar. El QR no debe incluir secretos. Un listener de Horizon detecta candidatos y el servidor concilia por destino + activo/issuer + importe exacto + memo/ID; pagos parciales, excedidos o ambiguos quedan en revisión, nunca “pagados” automáticamente.

### Automatizaciones seguras

- Reglas de alerta (ej. “avisame si llega más de X USDC”): lectura y notificación primero.
- Pagos recurrentes o agentes: **opt-in separado**, cuenta/agente limitado, límites por operación y por día, lista permitida de destinos, pausa/revocación, ventana de validez, simulación y registro de auditoría. Para fondos reales, preferir enforcement Soroban/on-chain o wallet policy, no solo límites de frontend.
- Ninguna instrucción generada por IA puede cambiar una política, agregar un beneficiario o aprobar una firma sin confirmación humana.

### Funciones de alto valor

- **Conversión fiat/crypto:** cotización de anchor/DEX con fuente, spread, comisión, expiración y protección de slippage; región y disponibilidad sujetas al proveedor. No presentar precio indicativo como ejecutable.
- **Agenda local:** alias, favorito y etiqueta de confianza definida por el usuario; nunca afirmar identidad legal por conocer una dirección.
- **Webhooks rápidos:** plantillas para `payment.detected`, `payment.confirmed`, `payment.review_required`; firmas HMAC en servidor, idempotencia, reintentos seguros y secretos jamás en extensión.
- **Métricas comercio:** cobrado, pendiente, rechazado y revisiones por periodo, moneda y red; exportar CSV/JSON con zona horaria indicada y opción de excluir datos personales.
- **Soroban:** visor de contrato/método/argumentos, red, simulación, footprint y cambios de estado legibles. Mostrar ID de contrato y código verificado solo con fuente confiable; exigir firma explícita. Nunca sugerir “seguro” basado únicamente en una revisión de IA.
- **Recibos compartibles:** enlace de verificación por hash/red y exportación de evidencia pública con caveat; separar recibo de blockchain de comprobante comercial.

## 4. Asistente inteligente local

### Tareas apropiadas

- Convertir preguntas en **borradores**: “¿Cuánto recibí hoy en USDC?” o “prepará un link por 20 XLM con memo factura 84”.
- Explicar estados, memos, trustlines, tarifas y errores con datos seleccionados del panel.
- Resumir transacciones y detectar valores fuera de patrones locales con aviso de que no es detección de fraude garantizada.
- Generar consultas estructuradas para un motor determinista.

### Límites necesarios

El modelo nunca recibe ni necesita seed phrase, secret key o firma. Nunca construir transacciones a partir de texto libre sin esquema tipado, validadores Stellar y pantalla de revisión. La IA no es oráculo de precios ni análisis AML. Los datos salen del dispositivo solo con permiso explícito; contexto de conversación con borrado y retención configurable. Respuestas con enlaces a la evidencia de Horizon y señalización de datos no disponibles.

### Cinco SLM candidatos

Las cifras de memoria cambian según cuantización y runtime; probar en los equipos objetivo antes de elegir. Verificar licencia y términos del checkpoint al momento de distribuir.

| Modelo | Uso sugerido en Orbit | Consideración | Descarga / ejecución |
|---|---|---|---|
| **Qwen3-0.6B** | Primera prueba para clasificar intención, generar borradores JSON y responder FAQs cortas en equipos modestos. | Muy pequeño; imponer salida estructurada y controlar modo “thinking” para evitar latencia/costo innecesario. La ficha oficial reporta 0.6B y soporte multilingüe. | [Hugging Face oficial](https://huggingface.co/Qwen/Qwen3-0.6B) · [Ollama Qwen3](https://ollama.com/library/qwen3) · runtime recomendado de prueba: llama.cpp/Ollama. |
| **Gemma 3 1B IT** | Asistente compacto de texto; buena alternativa para pruebas offline en escritorio. | 1B; acceso/licencia de Google requiere aceptar términos. Revisar condiciones antes de redistribuir. | [Hugging Face oficial](https://huggingface.co/google/gemma-3-1b-it) · [Ollama Gemma 3](https://ollama.com/library/gemma3). |
| **Llama 3.2 1B Instruct** | Respuestas cortas, comandos locales con esquema y ayuda de interfaz. | Tamaño pequeño; licencia Llama con condiciones de uso, no asumir Apache/MIT. Auditar licencia para el producto y territorio. | [Hugging Face oficial](https://huggingface.co/meta-llama/Llama-3.2-1B-Instruct) · [Ollama Llama 3.2](https://ollama.com/library/llama3.2). |
| **Phi-4-mini-instruct (3.8B)** | Mejor candidato si priorizamos instrucciones y razonamiento breve sobre el consumo mínimo. | Más pesado que los modelos de 1B; MIT según la ficha oficial consultada. Mantener límites de tokens para una isla ligera. | [Hugging Face oficial](https://huggingface.co/microsoft/Phi-4-mini-instruct) · [Ollama Phi-4 mini](https://ollama.com/library/phi4-mini). |
| **Ministral 3B Instruct** | Alternativa edge con buen soporte de instrucciones; evaluar calidad de español con un set propio antes de adoptarlo. | 3B; la ficha de Ministral 3B consultada indica Apache 2.0, pero comprobar la variante exacta descargada. | [Hugging Face oficial](https://huggingface.co/ministral/Ministral-3b-instruct) · [Ollama Ministral](https://ollama.com/library/ministral-3). |

**Recomendación inicial:** prototipo con Qwen3-0.6B o Gemma 3 1B para tareas cortas, y Phi-4-mini como comparación de calidad. Ejecutar una evaluación interna en español rioplatense con direcciones, memo, XLM/USDC, cifras y casos adversariales; no decidir por benchmark general. En web, ejecutar localmente mediante WebGPU/WASM cuando haya soporte; en escritorio, empaquetar runtime local opcional (p. ej. llama.cpp) y descargar modelos por separado con consentimiento. El panel debe funcionar sin el modelo.

## 5. Arquitectura e instalación

### Etapa 1 — Extensión web (MVP)

- Extensión Chromium Manifest V3, botón de toolbar, popup/isla y Side Panel API para la vista expandida. En Firefox/otros navegadores, adaptar APIs y revisar compatibilidad.
- PWA de BalsePay para móvil; no prometer overlay persistente sobre otras apps en el navegador móvil.
- Worker/background conecta a Horizon streams con reconexión y fallback de polling. UI usa mensajes internos; no exponer claves.
- Balse API opcional para checkout, matching, webhooks y notificaciones push. Los endpoints de Horizon/RPC se allowlistean; validar red y respuestas.
- Freighter u otra wallet compatible conserva la custodia y firma.

### Etapa 2 — Escritorio

Tauri (preferible por footprint frente a un Chromium completo) con ventana transparente, `always-on-top` opt-in, área segura, atajo configurable y permisos explícitos de inicio automático. Model runtime separado/proceso aislado, descargable y apagado por defecto. Actualizaciones firmadas y modelos con hashes publicados.

### Instalación simple para el usuario

1. Instalar desde tienda oficial de extensión o paquete firmado del sitio Balse.
2. Elegir modo: solo lectura / conectar wallet / ocultar saldos.
3. Seleccionar red, conectar wallet en su interfaz oficial y confirmar los permisos.
4. Opcional: descargar modelo local y elegir tamaño; mostrar espacio requerido y licencia antes de bajar.
5. Crear primer cobro o importar contactos localmente; tutorial breve de recuperar hash y reconocer Testnet.

### Privacidad, robustez y distribución

- Cifrado de datos locales sensibles, permisos mínimos, CSP estricta, dependencias y builds reproducibles; no persistir secretos de wallet.
- Separar funciones de lectura de funciones que construyen transacciones; revisión humana antes de firmar.
- CORS/hosts limitados, no insertar scripts remotos en páginas, no guardar secretos de webhook en cliente.
- Métricas locales opt-in; telemetría de producto apagada por defecto para balances, direcciones y prompts.
- Estados offline, stale y reconectando visibles; nunca traducir “no se encontró” en “falló”.

## 6. Roadmap recomendado

1. **MVP lectura:** isla, selección de cuenta/red, balance, feed Horizon, privacidad rápida y deep link al recibo.
2. **Cobros Balse:** solicitud, QR, enlace, memo único, matching exacto y BalseKit descargable.
3. **Acciones:** envío con preflight, contactos, conversión cotizada y exportación de reportes.
4. **IA local:** FAQs y extracción a borrador tipado; benchmark de español y casos de seguridad; sin firma ni ejecución.
5. **Automatización/Soroban:** políticas de gasto, webhooks firmados y simulación de contratos tras revisión de seguridad independiente.

**Métricas de éxito:** tiempo hasta crear/compartir cobro; porcentaje de solicitudes conciliadas sin revisión; tasa de pago fallido por trustline/memo/red; tiempo para recuperar una transacción incierta; uso de hide-balance; precisión del asistente en campos estructurados (y tasa de abstención ante ambigüedad).

## Referencias de inspiración

- [RocketPay, Stellar LATAM Hackathon](https://dorahacks.io/hackathon/stellar-latam): mensajería → enlace/QR → consulta de transacción.
- [Stellar Hacks: Agents — ganadores](https://dorahacks.io/hackathon/stellar-agents-x402-stripe-mpp/winner): pagos por llamada, integración y presupuestos; inspiración para automatizaciones guardadas bajo límites, no para copiar custodia.
- [Build Better on Stellar — ganadores](https://dorahacks.io/hackathon/build-on-stellar/winner): payroll, acceso financiero e integraciones como líneas de producto.

## Estado de implementación del MVP (13 de diciembre de 2026)

Implementado en la rama de trabajo: Balse Orbit colapsada/expandida dentro del dashboard, balances XLM y activos clásicos con emisor identificable, alertas de pagos entrantes desde el stream Horizon existente, acceso a recibos locales, acciones rápidas y apertura del copiloto heurístico ya existente. También se añadió manifiesto PWA, icono 512 px, service worker con cache de shell/estáticos y bypass explícito para `/api/`; los datos API y pagos no se cachean. Instalación standalone depende de las capacidades del navegador.

**Aún no implementado:** extensión Chromium independiente, aplicación Tauri, modelo SLM descargable/integrado, backend de notificaciones/webhooks del Orbit, reglas de gasto Soroban, conversión integrada en la isla y certificación/auditoría de contratos. El copiloto actual usa reglas locales y consultas de solo lectura, no un modelo generativo. La firma continúa en wallet externa y requiere aprobación explícita.

*Este documento es la dirección de producto; el MVP anterior cubre solo las funciones enumeradas como implementadas y no debe confundirse con el roadmap completo.*
