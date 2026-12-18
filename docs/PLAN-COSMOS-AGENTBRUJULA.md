# Hoja de ruta: BalsePay, experiencia de pagos y AgentBrujula

Este documento registra los pendientes y las ideas conversadas; **no declara que estén implementados, desplegados o auditados**. La similitud visual con otra plataforma no implica paridad funcional ni confirma las prestaciones o el estado de producción de esa plataforma.

## Punto de partida y entregas separadas

- La rama basada en PR #12 tiene una aplicación Stellar con integración directa de Freighter, pagos XLM, solicitudes y un Developer Hub local. La bóveda Soroban es experimental y no está integrada en la aplicación.
- La landing rediseñada, con acceso a documentación y menú informativo de idioma, se desarrolló sobre esa base. La interfaz solo está disponible en español.
- El ZIP Testnet posterior contiene un prototipo separado de API persistente, checkout, verificación y panel operativo. **No está integrado en esta rama** ni se ha probado con la nueva landing. Conservar ambos trabajos e integrar las diferencias, en especial en `frontend/src/App.tsx`, sin sobreescribir módulos a ciegas.
- No se ha demostrado una transacción real de extremo a extremo en Stellar Testnet para el flujo de checkout del prototipo. No hay auditoría ni autorización para uso con fondos reales.

## Pendientes prioritarios

1. **Unificar versiones:** recuperar el último ZIP Testnet, integrarlo con la landing y verificar que rutas, checkout, operaciones, Developer Hub y funcionalidades existentes convivan. No reemplazar `App.tsx` sin revisar los cambios de ambas versiones.
2. **Probar Testnet de extremo a extremo:** con una wallet propia y activos de prueba, crear el checkout, efectuar un pago real en Testnet, comprobar memo/destino/monto/red, verificar la acreditación y conservar la evidencia real. No usar hashes inventados ni presentar simulaciones como pagos reales.
3. **Robustecer los cobros:** políticas de expiración y revocación, pagos tardíos, duplicados, reinicios de Testnet, recuperación y conciliación; hacer explícitas las limitaciones del detector automático y las entregas repetidas de webhooks.
4. **Cuentas y comercios:** usuarios, autenticación, sesiones, roles y permisos con aislamiento de comercios. Las API keys del prototipo no sustituyen un sistema completo de usuarios y roles.
5. **Seguridad y operación:** protección SSRF y controles de red para webhooks, TLS y secretos, límites, registros y monitoreo, copias de seguridad con restauración probada y revisión de seguridad independiente. No usar en producción ni con fondos reales antes de validar su preparación.
6. **Idiomas y documentación:** implementar internacionalización y traducciones completas antes de ofrecer otros idiomas. Crear documentación de producto y API ajustada a la implementación y a su estado real.
7. **Experiencia de desarrolladores:** evaluar documentación, SDKs y widgets según prioridades; el Hub de PR #12 es local, los borradores SEP-7 no confirman pagos y su simulador no entrega webhooks reales. El backend experimental del ZIP requiere pruebas de integración adicionales.
8. **Bóveda y contratos:** definir requisitos de custodia, autorización, recuperación y límites; integrar únicamente después de pruebas y revisión independiente. La bóveda actual sigue siendo experimental.
9. **Antes de buscar paridad adicional:** definir qué funciones de la referencia realmente interesan —por ejemplo redes, activos, catálogos, analítica o soporte—, junto con su alcance técnico y legal. No asumir que ya existen ni que son imprescindibles.

## Evaluación inicial de AgentBrujula

Referencia revisada: [README fijado al commit `1edae5e`](https://github.com/brujulalatam/agentbrujula/blob/1edae5e06f691d3a7842cb1af2a2bd973c8f4486/README.md), [licencia Apache 2.0](https://github.com/brujulalatam/agentbrujula/blob/1edae5e06f691d3a7842cb1af2a2bd973c8f4486/LICENSE) e [informe de verificación](https://github.com/brujulalatam/agentbrujula/blob/1edae5e06f691d3a7842cb1af2a2bd973c8f4486/VERIFICATION.md). Es una lectura preliminar, no una auditoría ni una prueba independiente.

El proyecto describe un marketplace de agentes sobre Stellar con orquestador FastAPI, servicios de agentes, x402, mensajería A2A y contratos Soroban de registro, escrow y comprobaciones. Su caso principal son tareas de agentes, distinto del checkout de BalsePay.

### Ideas a evaluar, después de unificar y verificar el flujo básico

- **Escrow como referencia de diseño:** estudiar estados, plazo, cancelación/reembolso y reparto para un posible caso de pago condicionado en Testnet. Definir quién puede autorizar liberación y reembolso, riesgos de oráculo, fallos del servicio y recuperación. Un control de proporción de texto no demuestra calidad ni cumplimiento comercial.
- **x402 como experimento futuro:** estudiar si la modalidad concreta del proyecto es interoperable con los clientes y facilitadores que se quieran admitir. Diseñar y probar una integración separada para pagos de APIs, sin afirmar compatibilidad solo por usar el nombre del protocolo.
- **Patrones operativos:** revisar pruebas de transiciones, reembolsos, límites e idempotencia. Adaptarlos a los requisitos y arquitectura propios en vez de copiar todo el marketplace.
- **A2A/agentes:** solo si se decide ofrecer un producto de agentes; no es necesario para cobros y checkouts normales. Cualquier agente debe operar con límites y aprobación explícita, sin acceso irrestricto a fondos o secretos.

### Precauciones

- Apache 2.0 permite reutilización bajo condiciones, pero si se incorpora código hay que revisar sus obligaciones, conservar avisos y atribución aplicables y comprobar licencias de dependencias. Esta nota no es asesoramiento legal.
- El informe de verificación publicado corresponde a otro commit (`ea95b3c`) y un árbol con cambios sin confirmar; incluye fallos, omisiones y timeouts. No describe necesariamente el estado actual y no sustituye correr pruebas de forma independiente.
- El propio README califica la memoria hebbiana como experimental y reporta que su benchmark de continuidad no demuestra mejora. No presentar ese mecanismo como validado ni priorizarlo para pagos.
- No se ha verificado despliegue, interoperabilidad, auditoría ni seguridad de los contratos o servicios de AgentBrujula. No copiar contratos a producción ni usar USDC o fondos reales sin revisión y validación independientes.

## Orden sugerido

Primero integrar y probar Testnet; después usuarios, seguridad y operación; luego una prueba aislada de escrow Testnet si el caso de uso lo justifica; finalmente considerar x402 o agentes como productos opcionales. Cualquier cambio posterior requiere definir alcance y autorización antes de publicar o desplegar.

## Integración posterior: landing + API Testnet

La landing incorpora acceso al centro de operaciones experimental y una ilustración ASCII decorativa con respeto a movimiento reducido; no muestra estado de red. Se recuperó la API/checkout y su panel de operaciones de la entrega Testnet anterior, preservando la navegación del dashboard. Se agregó un comando para copia consistente de SQLite (`docs/API-TESTNET.md`). Las pruebas locales y sintéticas no sustituyen una transacción real en Stellar Testnet. El frontend requiere un proxy de mismo origen y una API propia configurada; la landing no convierte el despliegue estático anterior en un servicio activo.

Siguen pendientes una prueba real con wallet y Horizon, identidad/roles completos, aislamiento y mitigación SSRF para webhooks, observabilidad y despliegue seguro, traducciones reales, compatibilidad multiwallet y evaluación de escrow, x402 y agentes. Ninguna de esas capacidades se presenta como implementada o auditada.
