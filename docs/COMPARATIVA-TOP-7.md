# Comparación de los siete proyectos de la captura

La captura aportada es una **instantánea**, no un ranking en tiempo real. Incluye a BalsePay y seis proyectos, varios de sectores distintos. Puntos y commits no miden seguridad, adopción ni calidad. Las características de terceros son declaraciones de sus repositorios, no una auditoría o una prueba funcional independiente.

| Posición en captura | Proyecto | Puntos / commits en captura | Enfoque declarado | Comparación y aprendizaje para BalsePay |
|---|---|---:|---|---|
| 1 | BalsePay | 225 / 121 | Herramientas de pago y solicitudes en Stellar; checkout y API experimentales de Testnet. | Diferenciación en experiencia de cobro; falta evidencia de transacción Testnet real y endurecimiento antes de producción. |
| 2 | [MeritGate](https://github.com/pablosebastiangomez-dev/MeritGate) | 198 / 55 | Reputación de eventos con Soroban y Freighter; declara contrato en Testnet y demo. | Aprender de la evidencia pública de contrato y recorrido demostrable. No es un competidor directo de checkout. |
| 3 | [MagistraPass](https://github.com/E4C-desarrollo/MagistraPass) | 135 / 32 | Formación docente, credenciales Stellar y marketplace según su README. | Producto educativo de otro segmento; la claridad de casos de uso y credenciales aporta ideas, no equivalencia funcional. |
| 4 | [Juazeiro](https://github.com/kauevictor30/juazeiro) | 123 / 30 | Relayer de oráculo e indexador Soroban con guardia de actualización, reintentos y dashboard. | Infraestructura distinta; tomar como referencia recuperación documentada, estados de trabajo e idempotencia. Sus afirmaciones de Testnet no fueron verificadas aquí. |
| 5 | [Aesterial Impact Protocol](https://github.com/QueridaEugenia/aesterial) | 103 / 12 | Acuerdos de financiación con hitos en Soroban, dashboard e integración Freighter; Testnet temprana según README. | Financiación por hitos, no checkout general. Referencia para roles y trazabilidad, no prueba de paridad funcional. |
| 6 | [Cosmos Pay](https://github.com/CosmosPay/CosmosPay-Developer-Platform) | 98 / 24 | Plataforma para desarrolladores que describe checkout, dashboard, claves, webhooks y analítica. | Comparación más cercana: ampliar documentación y experiencia comercial; BalsePay aún no ofrece paridad ni seguridad de producción. |
| 7 | [AgentBrujula](https://github.com/brujulalatam/agentbrujula) | 95 / 23 | Marketplace de agentes con escrow, x402 y A2A según README. | Caso distinto; aprender de documentación de integraciones. BalsePay no implementa escrow, x402 ni agentes. |

## Prioridades recomendadas

1. **Demostración verificable:** ejecutar un pago real de prueba en Testnet, guardar hash y evidencia reproducible; nunca presentar datos de ejemplo como transacción.
2. **Seguridad y operación:** amenazas y revisión independiente; aislamiento y protección SSRF para webhooks, vencimiento de checkout, límites de solicitudes y gestión segura de secretos.
3. **Publicación segura:** mantener API y worker privados hasta tener infraestructura persistente, HTTPS, proxy mismo origen y controles. Una web estática no despliega el backend.
4. **Comercios y desarrolladores:** documentación de integración con ejemplos reproducibles, guía de configuración, accesibilidad y seguimiento de errores.
5. **Medir antes de presumir:** pruebas reales con usuarios, tiempos de integración y fiabilidad; no inferir adopción, precio o seguridad de los puntos o commits.

Fuentes: repositorios enlazados y captura del usuario. Las descripciones pueden cambiar y no se ha hecho una auditoría independiente de terceros.
