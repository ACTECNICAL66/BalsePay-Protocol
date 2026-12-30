# Revisión de preparación para producción

**Veredicto: NO LISTO para producción ni Mainnet.** Esta revisión es de ingeniería documental y automatizada sobre el checkout actual; no es auditoría independiente, pentest, validación legal, operación en infraestructura de producción ni autorización para usar fondos reales. No se habilitó ni se desplegó ningún servicio y no se envió ninguna transacción.

## Alcance de la revisión

Se revisaron frontend React/Vite, API Node/SQLite, flujos de pago/verificación, configuración de webhooks, workflows de CI y documentación existente de despliegue, recuperación y Vault. Se ejecutaron suites locales con proveedores de red simulados. No se accedió a secretos, wallets ni entornos remotos.

## Comprobaciones reproducibles de esta revisión

| Comprobación | Resultado observado | Límite |
|---|---|---|
| Frontend `npm test` | 292 pruebas en 85 archivos, todas pasan. | No es prueba de navegador/dispositivo ni operación de red real. |
| Frontend `npm run build` | Pasa (TypeScript y Vite). | No valida configuración del proveedor de hosting ni despliegue publicado. |
| Backend `npm test` | 66 pruebas, todas pasan. | Horizon/webhooks y otros externos se ejercitan con fixtures/simulaciones; no es un ensayo de carga. |
| Verificador Testnet `node --test scripts/testnet/*.test.mjs` | 49 pruebas, todas pasan. | Utiliza respuestas simuladas y es de solo lectura; no confirma una operación nueva en Horizon. |
| `npm audit` en `frontend/` y `backend/` | 0 vulnerabilidades reportadas por el registro al momento de la ejecución. | Es un resultado temporal de advisories de npm; no cubre Rust/WASM, configuración, código propio ni vulnerabilidades desconocidas. |
| Detección básica de archivos sensibles rastreados | Solo están versionados `.env.example` con placeholders. | No reemplaza escaneo histórico de secretos ni rotación si alguna vez se expuso una credencial. |
| Contrato Soroban | No ejecutable en este entorno: `cargo` no está instalado. | No se repitieron `cargo test`, Clippy ni build WASM localmente. La referencia de CI anterior indicada en `contracts/vault/MAINNET-READINESS.md` no es un resultado de este checkout. |
| `git diff --check` | Pasa para los cambios actuales. | Solo detecta problemas de whitespace. |
| API HTTP hardening | Implementado en esta tanda: `nosniff`, `DENY`, `no-referrer`, CSP restrictiva y `no-store`; límites de espera para headers/request/keep-alive y cantidad de headers; tests para headers y timeouts. | Mitigaciones de aplicación, no sustituyen TLS/proxy correctamente configurados, WAF/egress ni revisión externa. |
| CI de dependencias JS | Añadido `npm audit --audit-level=high` a workflows frontend/backend. | Debe confirmarse su ejecución verde en GitHub luego del push. No analiza Rust/WASM ni código propio. |

## Matriz de riesgos y bloqueos

| Área | Estado | Evaluación / siguiente evidencia requerida |
|---|---|---|
| Firma de pagos desde wallet | **Parcial / Testnet y Mainnet seleccionable en frontend** | **Verificación funcional Testnet confirmada por el operador:** pago simple E2E y operación/monitoreo del flujo completados correctamente. La confirmación cubre ese recorrido; la matriz de escenarios de fallo (red incorrecta, rechazo de wallet, timeout ambiguo, confirmación tardía y recuperación sin duplicar) sigue pendiente. No habilitar flujo Mainnet del frontend hasta revisión separada de configuración y política de activos. |
| Vault Soroban / escrow | **Bloqueado** | Despliegue Testnet documentado, pero sin ciclo E2E de depósito/retiro/escrow verificado, auditoría independiente, análisis de tokens adversarios, TTL/archive/restore probado ni operación de mantenimiento TTL ensayada. Mantener fuera de Mainnet y no depositar valor real. Ver `contracts/vault/MAINNET-READINESS.md`. |
| API/checkout | **Experimental, Testnet-only** | Usa Node SQLite; una instancia/almacenamiento persistente, backups con cifrado externo y secretos estables son requisitos. El servicio no es un backend serverless estático. Falta revisión de arquitectura de producción, multi-instancia/HA, migraciones/rollback y límites de carga. Ver `docs/API-TESTNET.md`. |
| Identidad, acceso y abuso | **Parcial** | Hay claves de API/merchant, firma wallet para escrituras públicas y algunos límites por proceso. No existe una solución de identidad/roles operativos de producción completa; límites en memoria se reinician y no protegen multi-instancia. Requiere límites distribuidos, administración/rotación/revocación ensayadas y monitoreo de abuso. |
| Webhooks y salida de red | **Bloqueado para exposición pública** | El código valida destinos y fija DNS/socket, pero la propia documentación señala mitigación experimental. Antes de habilitar: control egress a nivel infraestructura, pruebas de integración aisladas, DNS rebinding/IPv4-mapped IPv6 y revisión independiente. Mantener webhooks deshabilitados salvo entorno controlado. |
| Horizon/RPC y dependencias externas | **Parcial** | Hay manejo de errores y pruebas sintéticas; los servicios pueden rate-limit, degradarse o cambiar. Falta presupuesto/objetivo de disponibilidad, proveedor alternativo controlado, alertas, pruebas de fallos reales y reglas para estados ambiguos. No repetir pagos ante resultado incierto sin reconciliar hash. |
| Datos y recuperación | **Parcial** | Existe backup SQLite y runbook; el archivo no se cifra automáticamente. Falta probar restauración con almacenamiento/secretos reales, RPO/RTO acordados, cifrado, retención, control de acceso y conciliación de datos restaurados contra red. |
| Observabilidad/incidentes | **Parcial / bloqueado para producción** | La API ahora ofrece `GET /health/live` y `GET /health/ready` (el último comprueba lectura SQLite) con respuestas genéricas y pruebas automatizadas; el Centro de Operaciones muestra ambos estados en una comprobación puntual. Aún no hay alertas configuradas, métricas de Horizon/detector/webhooks, monitoreo de disco/latencia, responsable de guardia ni runbooks practicados. |
| Privacidad/legal/soporte | **Bloqueado** | Requiere determinar datos personales, retención, jurisdicciones, condiciones de servicio, soporte, responsabilidad y asesoramiento profesional para los países/activos objetivo. Este repositorio no puede resolverlo. |
| Cadena de suministro | **Parcial** | `npm audit` no encontró advisories. CI corre tests/build; falta revisión de permisos y pinning de acciones/dependencias de forma integral, escaneo de secretos/SBOM, política de actualización y revisión de builds/artifacts desplegados. |
| UX/accesibilidad | **Parcial** | Unit tests pasan y hay estilos de accesibilidad; no se ejecutaron pruebas manuales en móvil, lectores de pantalla, zoom, alto contraste ni navegador/wallets soportados. |

## Plan por fases — no ejecutadas salvo lo indicado

### Fase 0 — Congelar alcance y política de lanzamiento

- [x] Registrar que el estado actual no está listo para producción.
- [ ] Definir flujo mínimo del piloto y excluir explícitamente Vault, community API, webhook o cualquier función no aprobada.
- [ ] Nombrar operador responsable, activos, límites de importe/usuarios, jurisdicción y criterios de salida.

### Fase 1 — Seguridad del código y arquitectura

- [x] Ejecutar suites disponibles y `npm audit` en ambos paquetes JavaScript.
- [ ] Revisión independiente del commit exacto: frontend, backend, API/auth, gestión de secretos, webhook/SSRF y contratos si se incluyen.
- [ ] Cerrar hallazgos y volver a revisar; añadir escaneo de secretos/dependencias, SBOM y aprobación de artefactos.
- [ ] Definir controles de red/egress, límites distribuidos, accesos mínimos, rotación de secretos y estrategia de almacenamiento/escala.

### Fase 2 — Pruebas E2E controladas en Testnet

- [ ] Ejecutar en entorno aislado los flujos en navegador con Freighter: aprobación, rechazo, red equivocada, desconexión, timeout ambiguo, confirmación tardía y recuperación.
- [ ] Probar hash en Horizon para ambos contextos relevantes, sin interpretar solicitud/link/QR como pago.
- [ ] Si Vault está dentro del alcance, correr ciclo completo y casos adversos/TTL/archive/restore en Testnet; capturar evidencia reproducible y revisar artefactos.
- [ ] Ensayar caída de Horizon/RPC, reinicio de backend/worker, reintentos y webhook sin duplicar efectos.

### Fase 3 — Operación

- [ ] Desplegar solo un entorno de staging privado con HTTPS, almacenamiento persistente y secretos del gestor del proveedor.
- [ ] Añadir health/readiness, métricas, alertas, logs con redacción, límites de recursos, backups cifrados y restore ensayado.
- [ ] Documentar RPO/RTO, rollback, actualización/migración, incidentes, soporte y responsable operativo.
- [ ] Completar revisión legal/privacidad y pruebas de accesibilidad/usabilidad en dispositivos reales.

### Fase 4 — Go/no-go futuro

- [ ] Revisar evidencias de todas las fases, auditoría externa, hallazgos cerrados y límites del piloto.
- [ ] Obtener autorización explícita del responsable del producto para despliegue y prueba controlada; esta revisión no otorga esa autorización.
- [ ] Solo entonces diseñar una prueba de producción separada, con monto/activo/destinatario/riesgo acordados, plan de reversión y verificación independiente. No ejecutar operaciones Mainnet como parte de este trabajo.

## Decisión operativa actual

**Mantener el uso en Testnet y la Vault en estado experimental; no exponer el backend de prueba ni habilitar webhooks en redes no confiables. No probar producción todavía.** La próxima tarea segura es definir alcance del piloto y completar E2E en Testnet; la auditoría independiente, la revisión legal y el control de infraestructura requieren terceros/decisiones del operador y no se pueden declarar completados desde el código.
