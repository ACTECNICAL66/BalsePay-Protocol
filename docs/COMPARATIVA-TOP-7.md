# Top 7: comparación y oportunidades para BalsePay

La captura aportada es una **instantánea**, no un ranking en tiempo real: contiene a BalsePay y seis proyectos de categorías distintas. Los puntos y commits de la captura no demuestran calidad, adopción ni seguridad. Las capacidades de terceros son afirmaciones de sus repositorios, sin auditoría ni prueba funcional independiente.

## Método de calificación

La columna **utilidad / 5** es nuestra valoración editorial de cuánto puede aportar el proyecto como referencia para el objetivo actual de BalsePay: cobros claros y verificables en Stellar. **No es una nota de calidad general ni de seguridad** y no representa el puntaje oficial de la captura. Escala: **1** relación mínima; **2** idea indirecta; **3** una práctica adaptable; **4** varias prácticas relevantes; **5** referencia directa del caso de cobro. BalsePay no recibe esa nota porque es el proyecto evaluado, no su propia competencia.

| Captura | Proyecto | Puntos / commits de la captura | Enfoque declarado | Utilidad / 5 | Qué podríamos adaptar en BalsePay |
|---|---|---:|---|---:|---|
| 1 | **BalsePay** | 225 / 121 | Pagos, solicitudes y checkout Testnet experimental. | — | El operador aportó capturas de un pago web Testnet exitoso de 1 XLM y su hash. Falta repetirlo y obtener contraste independiente; no hay auditoría ni preparación para fondos reales. |
| 2 | [MeritGate](https://github.com/pablosebastiangomez-dev/MeritGate) | 198 / 55 | Reputación y acreditaciones para eventos con Soroban y Freighter. | **3/5** | Lenguaje sin jerga, recorridos por tipo de usuario y enlace visible a evidencia Testnet. No hace falta copiar su sistema de reputación. |
| 3 | [MagistraPass](https://github.com/E4C-desarrollo/MagistraPass) | 135 / 32 | Cursos, credenciales y marketplace docente; el README también describe asistencia contextual y checkout. | **3/5** | Guía contextual por paso, explicaciones de errores y ayuda de integración sin exponer claves; no hace falta incorporar un asistente de IA para lograrlo. |
| 4 | [Juazeiro](https://github.com/kauevictor30/juazeiro) | 123 / 30 | Relayer de oráculo e indexador Soroban con estados de trabajo y recuperación documentada. | **4/5** | Estados visibles de procesamiento, reintentos seguros, recuperación tras reinicio y panel de salud. BalsePay ya tiene bases experimentales, no la misma implementación. |
| 5 | [Aesterial](https://github.com/QueridaEugenia/aesterial) | 103 / 12 | Acuerdos de financiación por hitos con dashboard y Freighter. | **3/5** | Permisos por rol y línea de tiempo de acciones para comercios. Los pagos por hitos requieren investigación y no forman parte del checkout actual. |
| 6 | [Cosmos Pay](https://github.com/CosmosPay/CosmosPay-Developer-Platform) | 98 / 24 | Plataforma que describe checkout, claves, equipos, webhooks, productos y analítica. | **5/5** | Vencimiento y estado del checkout, onboarding, documentación de API, gestión de claves, equipo y métricas; es la referencia más directa para el caso de cobro. |
| 7 | [AgentBrujula](https://github.com/brujulalatam/agentbrujula) | 95 / 23 | Marketplace de agentes con escrow, x402 y A2A, según su README. | **3/5** | Documentar límites y flujos entre servicios; estudiar x402 como integración futura. Escrow, agentes y x402 no están implementados en BalsePay. |

## Diagnóstico separado de BalsePay

**Avance estimado: 3/5 provisional**, evaluación de madurez operativa, no una nota general del producto. El operador aportó capturas de un pago web Testnet exitoso de 1 XLM y reportó cuatro pagos adicionales con distintos importes; estos últimos no tienen hashes documentados en el repositorio. La repetición reportada fortalece la evidencia del flujo, pero no demuestra cobertura de fallos, seguridad ni preparación para producción. Escala usada: 1 = idea, 2 = prototipo con simulaciones, 3 = flujo Testnet probado con evidencia, 4 = piloto Testnet repetible con casos de fallo y controles operativos, 5 = operación productiva auditada y observada. No se requiere Mainnet para alcanzar una puntuación alta de calidad del prototipo; esta escala evalúa madurez operativa y no sustituye una evaluación de UX, ingeniería o seguridad. Ver [registro y límites](DEPLOYMENT_TXS.md).

## Plan de implementación propuesto

Las estimaciones son relativas, no plazos ni promesas. **Propuesto** no significa implementado.

| Orden | Inspiración | Propuesta concreta | Estado actual y dependencia | Esfuerzo | Criterio de aceptación |
|---|---|---|---|---|---|
| P0 | MeritGate | Demo Testnet verificable con enlace a explorador y explicación paso a paso. | Propuesto; requiere wallet y XLM de prueba. No registrar semillas ni claves. | Medio | Pago de prueba real con hash, red, importe y destinatario verificados; grabación sin secretos. |
| P0 | Juazeiro | Observabilidad y recuperación del cobro y webhook. | Hay estados e idempotencia experimentales; faltan métricas, pruebas de caída completas y revisión. | Medio | Reinicio y reintentos probados sin duplicar cobros; historial de intentos y errores visible al operador. |
| P0 | Seguridad | Aislamiento y mitigación SSRF de webhooks, límites y manejo seguro de secretos. | No listo para redes no confiables; requiere diseño de amenazas y revisión independiente. | Alto | Pruebas contra destinos internos/redirecciones, límites y controles de acceso; revisión externa antes de producción. |
| P1 | Cosmos Pay | Vencimiento de checkout y estado legible para el cliente. | Prototipo: nuevas solicitudes vencen en 30 minutos; verificación posterior pasa a revisión manual sin webhook. Falta resolución de casos y validación operativa. | Medio | Tests de límite temporal y verificación posterior, sin marcar como pagado sin evidencia; revisar el instante real del pago manualmente. |
| P1 | MeritGate y MagistraPass | Ayuda contextual para comercio y cliente, con términos sencillos. | Propuesto; sin acceso a secretos ni transacciones automáticas. | Bajo | Instrucciones accesibles por teclado y textos para error de red, wallet y Testnet, probados con usuarios. |
| P1 | Cosmos Pay y Aesterial | Roles de comercio, rotación y permisos granulares de claves. | Hay claves de comercio experimentales; no hay roles completos ni sesiones de usuario. | Alto | Tests de autorización entre comercios, revocación y permisos mínimos, sin exponer claves. |
| P2 | Cosmos Pay | Métricas y guía de integración con ejemplos reproducibles. | Propuesto; contar solo eventos verificables y minimizar datos sensibles. | Medio | Un comercio de prueba integra el flujo en un entorno aislado y distingue solicitado, verificado y fallido. |
| P3 | AgentBrujula y Aesterial | Investigación de x402 o pagos por hitos. | Exploración futura, no alcance actual. Requiere especificación, evaluación legal y revisión de seguridad. | Alto | Prototipo separado en Testnet y decisión documentada de continuar o descartar. |

**Orden recomendado:** evidencia Testnet → seguridad y recuperación → checkout y ayuda → roles y métricas → investigación de nuevas integraciones. Antes de reutilizar código de terceros, revisar licencia, atribución, compatibilidad y seguridad; estas propuestas no presuponen permiso para copiar código.

Fuentes: repositorios enlazados, `docs/API-TESTNET.md`, pruebas locales de BalsePay y captura del usuario. Las descripciones externas pueden cambiar; no se verificó independientemente el funcionamiento desplegado de los terceros.
