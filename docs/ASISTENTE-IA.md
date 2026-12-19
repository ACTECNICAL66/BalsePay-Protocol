# Asistente de BalsePay: agente local y límites

El Copiloto visible en el frontend usa `frontend/src/lib/balseAgent.ts`: coincidencia determinista de intenciones y reglas locales, sin modelo generativo, API key ni envío del texto del chat a Gemini. Las consultas de pagos, soporte y respuestas rápidas no requieren cuenta de IA ni servicio backend. Las cotizaciones consultadas pueden solicitar datos públicos a CoinGecko/Alternative.me; cuando ya está abierta la vista de Mercado, las monedas cargadas allí se reutilizan. Conversión y precios son orientativos, dependen de la disponibilidad/latencia del proveedor y no son precios de ejecución ni asesoramiento financiero.

## Capacidades

- Consultar cotizaciones de los activos recibidos desde la tabla de Mercado y seleccionar la moneda correspondiente.
- Convertir USD/XLM con la cotización XLM/USD disponible.
- Precompletar, de forma inerte, un pago de un solo destinatario. Requiere una dirección Stellar pública válida y un monto positivo; USDC solo se admite en Testnet.
- Ayuda de Freighter, Testnet, Friendbot y comisiones. Friendbot se abre únicamente tras pulsar el botón de acción; usa la dirección pública conectada.
- Inspeccionar URI SEP-7 o consultar hashes directamente en Horizon en modo de solo lectura.
- Chips de sugerencias que ejecutan consultas conocidas.

## Seguridad

El agente no recibe claves, no usa APIs de Freighter, no firma, no envía transacciones ni realiza swaps. `FILL_PAYMENT` únicamente completa campos del formulario. El usuario debe revisar destinatario, monto, activo, red, emisor/trustline y comisión; la aprobación final sucede manualmente en Freighter. Un URI SEP-7 o un borrador no prueba que exista una transacción ni que haya sido confirmada.

La ruta server-side `/api/assistant` y `backend/src/assistant.js` se conservan para su integración opcional previa, pero el chat actual no la invoca. Si se reactivara, revisar el consentimiento, privacidad y configuración de secretos antes de publicarla. No pegar frases semilla, claves privadas ni información sensible en el chat.

Los proveedores de mercado y Horizon son servicios externos con disponibilidad y latencia variables. El hash consultado se envía al Horizon de la red seleccionada, no a un modelo generativo. La comisión estimada puede variar; verificarla en Freighter antes de aprobar.
