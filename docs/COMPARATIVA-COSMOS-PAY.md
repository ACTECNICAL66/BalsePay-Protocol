# Comparativa técnica: Developer Hub de BalsePay y Cosmos Pay

## Alcance de la comparación

- **Cosmos Pay**: características declaradas por el [README de CosmosPay-Developer-Platform, commit `5de0402`](https://github.com/CosmosPay/CosmosPay-Developer-Platform/blob/5de040254308fa9cee32580c8441658f02761918/README.md). Describen su arquitectura y requieren servicios externos; no verificamos despliegue, disponibilidad, auditoría ni funciones en producción.
- **BalsePay**: implementación de este repositorio en la rama de trabajo. El Developer Hub es un laboratorio local en el navegador. No se evaluaron transacciones reales ni compatibilidad de wallets externas para esta comparación.
- El tamaño de un archivo no mide calidad ni cobertura de pruebas: a continuación se comparan comportamientos concretos.

| Aspecto | Cosmos Pay — declarado en su repositorio | BalsePay — implementado aquí |
|---|---|---|
| Arquitectura | Aplicación Astro SSR, autenticación, PostgreSQL, APISIX y Payments API como servicios separados. | Frontend React; el Hub no tiene backend, servidor de pagos ni API de desarrollador. |
| Cuentas, equipos y API keys | Organizaciones, miembros, roles, invitaciones y gestión de claves API. | No implementados en el Hub. |
| Redes | Payment intents en Stellar, Solana y Monad; swaps a través de otras redes, según README. | Stellar Testnet/Mainnet. El Hub genera solicitudes; no implementa Solana, Monad ni swaps. |
| Payment intents | Creación y gestión conectadas a Payments API; validación de transacciones declarada. | Borrador solo local, con ID local; no representa una orden persistida ni una liquidación. |
| Enlaces y QR | Checkout alojado por enlace con QR, importe y estado en vivo declarados. | URI SEP-7 y QR sin firmar, no alojados ni monitoreados. Generar o compartir no envía ni confirma un pago. |
| Wallet | El repositorio documenta handler `web+stellar:` y apertura desde checkout. | Integración directa existente con Freighter en el panel; la red y cuenta se revisan antes de firmar. Enlaces externos dependen de cada wallet, sin integración ni prueba multiwallet. |
| Activos | Productos y enlaces de precio; se presenta como plataforma de stablecoins. | XLM nativo y entrada manual de código/emisor de activos clásicos, sin verificar autenticidad, existencia, trustlines o liquidez. |
| Agenda / clientes | Gestión de clientes del comercio declarada. | Agenda local de direcciones y alias en `localStorage`; no es CRM ni sincroniza. |
| Webhooks | Registro de endpoints, inspección y reenvío de entregas y rotación de secretos declarados. | JSON sintético con `simulated: true` y HMAC local. No hay endpoints, entregas, reintentos ni confirmación on-chain. |
| Integración web | Script con botón y checkout embebido declarados. | Snippet HTML de enlace SEP-7. No es widget de checkout ni comunica estado. |
| Idiomas | README declara inglés, español, portugués, francés y alemán. | Interfaz actual en español; sin sistema multilingüe en el Hub. |
| Productos, analítica y soporte | Catálogo, analítica, logs y tickets declarados. | No implementados en el Hub. El historial local existente del panel es distinto de analítica de comercio. |
| Pruebas | El README describe `dev:mock` para vistas sin servicios; no se ejecutaron sus pruebas. | Pruebas unitarias y de interfaz local; no demuestran pagos reales, seguridad ni compatibilidad externa. |

## Cambios frente a `BalsePay-Developer-Hub-revisado.zip`

La versión revisada anterior ya incluía la guía de inventario, protección ante agenda ilegible, comprobación de URI mal codificadas, descarte de vistas previas obsoletas y advertencias de simulación. Esta iteración agrega:

1. Botones para copiar la URI y el snippet HTML, con aviso y alternativa manual si el navegador deniega el portapapeles.
2. Protección ante resultados asíncronos obsoletos del simulador HMAC: si se editan los datos mientras se calcula, no se muestra como actual una firma calculada con datos anteriores.
3. Pruebas del comportamiento de copiado permitido, no disponible y denegado, además de la presente comparativa.

No se incorporaron API keys, checkout alojado, webhooks reales, seguimiento de pagos ni integración de otras cadenas o wallets. Las diferencias son de alcance y arquitectura, no una certificación de superioridad de producto.
