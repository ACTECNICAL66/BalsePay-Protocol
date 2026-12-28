# Respuestas breves para preguntas del jurado

Estas respuestas describen el estado del prototipo; no prometen operación productiva.

## 1. ¿Qué pasa si falla un webhook o RPC?

Un fallo de RPC/Horizon deja el resultado sin confirmar; no significa automáticamente que la transacción haya fallado. Se consulta el mismo hash antes de intentar otra operación. Los webhooks persistidos se reintentan con espera progresiva mientras el worker esté activo; la entrega es al menos una vez, así que el receptor debe deduplicar por ID. El endpoint manual programa un reintento, pero no confirma que el receptor lo haya procesado. El runbook documenta revisión, backup y restauración: [`RECUPERACION-OPERATIVA.md`](RECUPERACION-OPERATIVA.md).

## 2. ¿Cómo se evita el doble cobro?

Para crear checkout, la API admite un `Idempotency-Key` UUIDv4: misma clave, mismos datos y mismo ámbito recuperan la misma solicitud; cambiar los datos devuelve `409`. Esa protección requiere conservar la base SQLite y el secreto estable. No vuelve idempotentes los pagos Stellar firmados: ante un resultado de red incierto, se inspecciona el hash antes de volver a firmar o enviar. Las operaciones heredadas sin esa clave no tienen la misma garantía.

## 3. ¿Qué falta exactamente para Mainnet?

No está listo ni autorizado. Como mínimo: auditoría independiente del commit/artifacto final; ciclo completo de integración probado en Testnet (incluidos TTL/restauración y fallos); límites operativos, monitoreo/alertas, respuesta a incidentes y contingencia ensayada; verificación del despliegue publicado y aprobación explícita de lanzamiento. El Vault está desplegado en Testnet, pero su ciclo timelock/escrow no está demostrado. Ver [`MAINNET-LISTA.md`](MAINNET-LISTA.md) y [`contracts/vault/MAINNET-READINESS.md`](../contracts/vault/MAINNET-READINESS.md).
