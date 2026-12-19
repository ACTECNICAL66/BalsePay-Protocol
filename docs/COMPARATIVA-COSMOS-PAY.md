# Comparativa técnica: Developer Hub de BalsePay y Cosmos Pay

## Alcance de la comparación

- **Cosmos Pay**: características declaradas por el [README de CosmosPay-Developer-Platform, commit `5de0402`](https://github.com/CosmosPay/CosmosPay-Developer-Platform/blob/5de040254308fa9cee32580c8441658f02761918/README.md). Describen su arquitectura y requieren servicios externos; no verificamos despliegue, disponibilidad, auditoría ni funciones en producción.
- **BalsePay**: implementación de este repositorio en la rama de trabajo. El Developer Hub es un laboratorio local. El repositorio también incluye un prototipo de API y checkout Testnet documentado en [API Testnet](API-TESTNET.md). No se evaluaron transacciones reales ni compatibilidad de wallets externas para esta comparación.
- El tamaño de un archivo no mide calidad ni cobertura de pruebas: a continuación se comparan comportamientos concretos.

| Aspecto | Cosmos Pay — declarado en su repositorio | BalsePay — implementado aquí |
|---|---|---|
| Arquitectura | Aplicación Astro SSR, autenticación, PostgreSQL, APISIX y Payments API como servicios separados. | Frontend React y prototipo separado de API Node/SQLite para solicitudes Testnet; el Hub sigue siendo local y no existe servidor de pagos confirmado. |
| Cuentas, equipos y API keys | Organizaciones, miembros, roles, invitaciones y gestión de claves API. | Claves de comercio Testnet experimentales con alta y revocación por administrador, sin usuarios ni roles; el Hub sigue siendo local. |
| Redes | Payment intents en Stellar, Solana y Monad; swaps a través de otras redes, según README. | Stellar Testnet/Mainnet. El Hub genera solicitudes; no implementa Solana, Monad ni swaps. |
| Payment intents | Creación y gestión conectadas a Payments API; validación de transacciones declarada. | El Hub genera borradores locales; la API persiste solicitudes Testnet y permite verificar hashes. El operador reportó un ensayo verificado con API, pendiente de contraste independiente; [registro](DEPLOYMENT_TXS.md). |
| Enlaces y QR | Checkout alojado por enlace con QR, importe y estado en vivo declarados. | URI SEP-7 y QR sin firmar; checkout prototipo con API local, verificación manual y detector opcional experimental de Horizon Testnet; sin despliegue ni prueba real verificados. |
| Wallet | El repositorio documenta handler `web+stellar:` y apertura desde checkout. | Integración directa existente con Freighter en el panel; la red y cuenta se revisan antes de firmar. Enlaces externos dependen de cada wallet, sin integración ni prueba multiwallet. |
| Activos | Productos y enlaces de precio; se presenta como plataforma de stablecoins. | XLM nativo y entrada manual de código/emisor de activos clásicos, sin verificar autenticidad, existencia, trustlines o liquidez. |
| Agenda / clientes | Gestión de clientes del comercio declarada. | Agenda local de direcciones y alias en `localStorage`; no es CRM ni sincroniza. |
| Webhooks | Registro de endpoints, inspección y reenvío de entregas y rotación de secretos declarados. | El Hub tiene un simulador local; la API Testnet dispone además de una cola persistente con destinos HTTPS y secretos separados por comercio configurados por operador, firma HMAC y reintentos. Incluye panel básico de intentos y reenvío; no hay autoservicio ni controles de producción. |
| Integración web | Script con botón y checkout embebido declarados. | Snippet HTML de enlace SEP-7. No es widget de checkout ni comunica estado. |
| Idiomas | README declara inglés, español, portugués, francés y alemán. | Interfaz actual en español; sin sistema multilingüe en el Hub. |
| Productos, analítica y soporte | Catálogo, analítica, logs y tickets declarados. | No implementados en el Hub. El historial local existente del panel es distinto de analítica de comercio. |
| Pruebas | El README describe `dev:mock` para vistas sin servicios; no se ejecutaron sus pruebas. | Pruebas unitarias y de interfaz local; no demuestran pagos reales, seguridad ni compatibilidad externa. |

## Cambios frente a `BalsePay-Developer-Hub-revisado.zip`

La versión revisada anterior ya incluía la guía de inventario, protección ante agenda ilegible, comprobación de URI mal codificadas, descarte de vistas previas obsoletas y advertencias de simulación. Esta iteración agrega:

1. Botones para copiar la URI y el snippet HTML, con aviso y alternativa manual si el navegador deniega el portapapeles.
2. Protección ante resultados asíncronos obsoletos del simulador HMAC: si se editan los datos mientras se calcula, no se muestra como actual una firma calculada con datos anteriores.
3. Pruebas del comportamiento de copiado permitido, no disponible y denegado, además de la presente comparativa.

No se incorporaron usuarios y roles, checkout desplegado, webhooks multi-tenant de producción, seguimiento automático de producción ni integración de otras cadenas o wallets. Las diferencias son de alcance y arquitectura, no una certificación de superioridad de producto.
