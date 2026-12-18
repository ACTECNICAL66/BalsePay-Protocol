# Plan de seguridad y piloto: pendientes verificables

Este documento organiza las prioridades solicitadas; **no certifica su ejecución**. La API, checkout y workers actuales son experimentales y solo para Testnet. No usar fondos reales ni exponer el backend o el panel a redes no confiables.

| Prioridad | Resultado requerido | Estado actual / bloqueo |
|---|---|---|
| Pago Testnet | Pago real de prueba, hash, red, monto, destino y operación comprobables. | Script de ensayo en `DEMO-TESTNET-REAL.md`; Horizon y Friendbot inaccesibles desde este entorno. Falta ejecutar y revisar evidencia real. |
| Seguridad de salida | Defensa SSRF para webhooks que cubra DNS, IPv4/IPv6, cambios de resolución, conexiones y redirecciones; política de salida independiente. | **No implementada**. URLs solo de administradores confiables y salida restringida no equivalen a protección suficiente. |
| Abuso y autenticación | Límites por identidad y origen, política de secretos, rotación, permisos mínimos y registro sin secretos. | Existen claves y aislamiento experimentales, pero no controles completos ni roles de usuarios. |
| Checkout y pagos tardíos | Fecha de vencimiento verificable, reglas de conciliación para pagos tardíos y estados inequívocos. | No implementado. Acordar primero política de pagos tardíos; nunca descartar un pago confirmado por el solo hecho de vencer la interfaz. |
| Recuperación y observabilidad | Alertas, runbook, restauración y ensayo de fallo con registro de resultados. | Hay backup SQLite y pruebas de recuperación simuladas; faltan cifrado externo, supervisión operativa y simulacros en infraestructura real. |
| Experiencia comercial | Roles, instrucciones accesibles y onboarding probado por comercios. | Parcial; no se ha validado con comercios reales. |
| Revisión independiente | Auditoría de seguridad externa, corrección y nueva verificación. | Pendiente; no puede sustituirse por tests internos. |
| Revisión legal | Asesoramiento para países, activos, custodia, datos y obligaciones operativas. | Pendiente de profesionales y decisiones de negocio; no es asesoramiento legal. |
| Producción | Piloto limitado, infraestructura confiable, métricas, soporte, rollback y aprobación explícita. | No habilitado. Primero resolver los puntos anteriores. |

## Ensayo de recuperación antes de un piloto

En un entorno de prueba aislado, crear datos ficticios, guardar una copia usando `npm run backup`, cifrarla con una herramienta externa, restaurarla en una ruta nueva, ejecutar las verificaciones de integridad y probar la reconciliación. Registrar resultados sin secretos. Una restauración antigua puede perder solicitudes y registros de idempotencia: reconciliar antes de reintentar. El backup integrado no cifra ni constituye por sí mismo un plan de recuperación.

## Controles de salida recomendados

Hasta contar con un diseño y pruebas de SSRF completos, mantener webhooks deshabilitados o en un entorno aislado de confianza con control de red saliente. Los controles deben implementarse también fuera de la aplicación; bloquear nombres o hacer una consulta DNS previa sin fijar la conexión no evita rebinding. No afirmar seguridad de producción sin revisión independiente.
