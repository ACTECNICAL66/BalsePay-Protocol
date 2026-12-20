# Plan de seguridad y piloto: pendientes verificables

Este documento organiza las prioridades solicitadas; **no certifica su ejecución**. La API, checkout y workers actuales son experimentales y solo para Testnet. No usar fondos reales ni exponer el backend o el panel a redes no confiables.

| Prioridad | Resultado requerido | Estado actual / bloqueo |
|---|---|---|
| Pago Testnet | Flujo de pago de prueba reproducible con hash, red, monto, destino y operación comprobables. | El operador aportó capturas de un pago web exitoso de 1 XLM y reportó cuatro pagos adicionales exitosos con distintos importes. Los hashes adicionales no fueron aportados y no se verificaron independientemente; [registro](DEPLOYMENT_TXS.md). Próximo paso: conservar evidencia de una repetición y probar fallos y límites. |
| Seguridad de salida | Defensa SSRF para webhooks y política de salida independiente. | Mitigación experimental: validación de direcciones, DNS y conexión fijada con TLS y sin redirecciones, probada con simulaciones. Falta aislamiento de red, pruebas de integración reales y revisión independiente. |
| Abuso y autenticación | Límites por identidad y origen, política de secretos, rotación, permisos mínimos y registro sin secretos. | Existen claves y aislamiento experimentales, pero no controles completos ni roles de usuarios. |
| Checkout y pagos tardíos | Fecha de vencimiento verificable y conciliación de pagos. | Nuevos checkouts vencen a los 30 minutos; verificaciones posteriores quedan para revisión manual sin webhook. Faltan resolución de casos, pruebas con usuarios y validación operativa; no descarta pagos en red. |
| Recuperación y observabilidad | Alertas, runbook, restauración y ensayo de fallo con registro de resultados. | Hay backup SQLite y pruebas de recuperación simuladas; faltan cifrado externo, supervisión operativa y simulacros en infraestructura real. |
| Experiencia comercial | Roles, instrucciones accesibles y onboarding probado por comercios. | Parcial; no se ha validado con comercios reales. |
| Revisión independiente | Auditoría de seguridad externa, corrección y nueva verificación. | Pendiente; no puede sustituirse por tests internos. |
| Revisión legal | Asesoramiento para países, activos, custodia, datos y obligaciones operativas. | Pendiente de profesionales y decisiones de negocio; no es asesoramiento legal. |
| Producción | Piloto limitado, infraestructura confiable, métricas, soporte, rollback y aprobación explícita. | No habilitado. Primero resolver los puntos anteriores. |

## Ensayo de recuperación antes de un piloto

En un entorno de prueba aislado, crear datos ficticios, guardar una copia usando `npm run backup`, cifrarla con una herramienta externa, restaurarla en una ruta nueva, ejecutar las verificaciones de integridad y probar la reconciliación. Registrar resultados sin secretos. Una restauración antigua puede perder solicitudes y registros de idempotencia: reconciliar antes de reintentar. El backup integrado no cifra ni constituye por sí mismo un plan de recuperación.

## Controles de salida recomendados

La mitigación de aplicación valida DNS y fija la dirección al socket, pero mantener webhooks deshabilitados o en un entorno aislado de confianza con control de red saliente hasta completar pruebas y revisión independientes. Los controles deben implementarse también fuera de la aplicación; bloquear nombres o hacer una consulta DNS previa sin fijar la conexión no evita rebinding. No afirmar seguridad de producción sin revisión independiente.
