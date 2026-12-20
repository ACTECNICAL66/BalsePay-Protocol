# Evaluación competitiva de BalsePay

Corte: 13 de diciembre de 2026. Esta evaluación compara el código y pruebas locales de BalsePay con **funciones declaradas** por otros proyectos en sus fuentes públicas. No se compraron ni probaron sus servicios, no se verificaron disponibilidad, precios, seguridad, auditorías, cumplimiento ni escala comercial. No hay datos de usuarios o ingresos de BalsePay para calcular cuota de mercado. No es asesoramiento legal o financiero.

## Conclusión ejecutiva

**BalsePay está en fase de prototipo, no en paridad comercial con las plataformas de pagos analizadas.** Su oportunidad más defendible es una experiencia simple, abierta y enfocada en Stellar para desarrolladores y pequeños proyectos hispanohablantes, ampliable al inglés. El operador aportó evidencia de un pago web exitoso de 1 XLM y reportó cuatro pagos Testnet adicionales exitosos con distintos importes; los hashes de estos últimos no se aportaron. No hace falta usar Mainnet para mejorar el producto: las prioridades son validar el flujo y sus errores con Testnet, probar seguridad y recuperación, y observar tareas con usuarios antes de presentarlo como solución comercial. El aspecto visual por sí solo no acredita confiabilidad.

## Comparación por capacidades

| Dimensión | BalsePay en esta entrega | Competencia: funciones declaradas | Brecha/prioridad |
| --- | --- | --- | --- |
| Primer contacto | Landing español/inglés, accesos, responsive; app operativa solo en español. | Cosmos Pay declara una interfaz multilingüe. | Traducir app, checkout, documentación y demo; probar con usuarios. |
| Solicitudes | SEP-7 y QR en el navegador; API y checkout XLM Testnet prototipo con verificación manual y detector experimental. El operador aportó capturas de un pago web Testnet de 1 XLM y reportó cuatro pruebas exitosas adicionales con distintos importes; sus hashes no fueron aportados. | Cosmos Pay declara intents, checkout alojado y validación; NOWPayments declara API, facturas y plugins. | Probar casos de error, registrar evidencia reproducible y no considerar un QR como pago. |
| Wallets/redes | Freighter integrada directamente; app permite Testnet/Mainnet; API solo XLM Testnet. No se comprobó interoperabilidad de enlaces con otras wallets. | Cosmos Pay declara Stellar, Solana y Monad; NOWPayments declara pagos Stellar y numerosas criptomonedas. | Consolidar Stellar antes de añadir redes; probar otras wallets y activos específicamente. |
| Integración y comercio | Hub local, API SQLite, claves de comercio, idempotencia y webhooks prototipo; requiere instalación propia. | Cosmos Pay declara organizaciones, roles, claves por ámbito, webhooks, catálogo y analítica. NOWPayments declara plugins e integración de facturas. | Autenticación y roles, aislamiento, expiración de enlaces, mitigación SSRF, monitoreo y recuperación; después integraciones comerciales. |
| Autoalojamiento | API y checkout pueden ejecutarse localmente; comando de copia SQLite, sin despliegue productivo demostrado. | BTCPay Server declara autoalojamiento, facturas, API e integraciones, con foco en Bitcoin. | Es un comparador de experiencia de autoalojamiento, **no** evidencia de soporte Stellar en BTCPay. Se requieren guías y restauración ensayada. |
| Seguridad y confianza | Validaciones y pruebas automatizadas; código y limitaciones visibles. No existe auditoría independiente ni garantía de seguridad. | Las fuentes comerciales describen características, no prueban auditoría o seguridad efectiva. | Revisión independiente, threat model, gestión de secretos, prevención de abuso, backups y simulacros de recuperación. |

Fuentes primarias: [Cosmos Pay Developer Platform](https://github.com/CosmosPay/CosmosPay-Developer-Platform) (funciones declaradas de su repositorio); [NOWPayments, pagos Stellar](https://nowpayments.io/supported-coins/stellar-payments); [BTCPay Server](https://btcpayserver.org/). Las ofertas pueden cambiar y dependen de jurisdicción, cuenta y configuración. La comparación no supone que alguno tenga todas sus funciones disponibles para todos los usuarios.

## Posicionamiento recomendado

- **Hoy:** laboratorio abierto para explorar pagos Stellar y un prototipo autoalojado de checkout XLM en Testnet; no una pasarela comercial garantizada.
- **Diferenciación a validar:** onboarding claro en español e inglés, seguridad explicada en lenguaje sencillo y ejemplos pequeños reproducibles para desarrolladores Stellar. El mercado no ha confirmado aún que esas características sean únicas o suficientes.
- **No prometer:** cobertura multichain, conversión fiat, otras wallets integradas, pagos verificados automáticamente con garantía, producción o auditoría.

## Plan medible

1. **Fiabilidad:** repetir una transacción propia de Testnet y conservar evidencia verificable de red, hash, operación y memo; probar también monto/memo incorrectos y reinicios. La primera transferencia reportada está en el [registro](DEPLOYMENT_TXS.md), pero una prueba no demuestra repetibilidad. Sin claves privadas en chat ni capturas.
2. **Seguridad:** threat model, expiración/revocación de enlaces, defensa SSRF, límites de tasa, aislamiento de comercios, autenticación y roles; revisión de terceros antes de dinero real.
3. **Alcance real:** traducir app y checkout, preparar documentación inglesa, metadatos rastreables y páginas por idioma; medir búsqueda, rendimiento y conversiones solo después de un despliegue autorizado y con privacidad apropiada. La selección de idioma de la landing actual es cliente y no implica indexación separada.
4. **Validación de producto:** entrevistas y tareas observadas con usuarios de prueba; medir si pueden crear una solicitud y explicar la diferencia entre QR y pago confirmado. No fijar cifras de éxito sin línea de base.
5. **Distribución:** guía de instalación reproducible, un ejemplo de integración y una extensión de tienda solo después de cerrar las brechas anteriores. Comparar costes, operación y soporte antes de comprometer promesas comerciales.

Ver también [API Testnet](API-TESTNET.md) y [plan Cosmos/AgentBrujula](PLAN-COSMOS-AGENTBRUJULA.md).
