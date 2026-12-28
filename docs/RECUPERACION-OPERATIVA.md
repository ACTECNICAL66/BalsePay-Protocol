# Recuperación operativa del backend Testnet

**Alcance:** runbook para el prototipo de API/checkout/webhooks en Stellar Testnet. No es un plan de continuidad de producción ni autoriza Mainnet. SQLite y sus copias contienen datos sensibles; no subirlas al repositorio ni adjuntarlas a logs.

## Backup verificado

1. Detené cambios de esquema o despliegues durante una actualización. El backup SQLite puede ejecutarse con la API activa porque usa el mecanismo de backup de SQLite e incluye cambios confirmados en WAL.
2. Ejecutá desde `backend/`:

   ```sh
   npm run backup -- RUTA_BASE RUTA_NUEVA_DE_COPIA
   ```

   La carpeta destino debe existir y el archivo no debe existir previamente. El comando reserva un destino nuevo con permisos privados, no sobrescribe copias y ejecuta `PRAGMA quick_check`; si falla, elimina el archivo incompleto y devuelve error. **No cifra** la copia: cifrala y almacenala fuera del repositorio con herramientas externas.
3. Conservá `BALSEPAY_IDEMPOTENCY_SECRET` en un gestor de secretos separado del backup. Sin el mismo secreto, los enlaces derivados existentes no se pueden recuperar de forma compatible.
4. Antes de depender del backup, ensayá su restauración en una ruta nueva y aislada; `quick_check` verifica integridad SQLite, no integridad del negocio ni que no falten operaciones.

## Restauración y conciliación

1. Detené todos los procesos que usan la base destino y preservá una copia de la base actual antes de reemplazarla.
2. Descifrá el backup fuera de rutas públicas y restauralo en almacenamiento persistente privado, manteniendo permisos restrictivos.
3. Ejecutá la aplicación de prueba contra la base restaurada y revisá integridad, solicitudes, verificaciones, eventos y registros de idempotencia. No conectes wallet ni reenvíes transacciones como parte de esta comprobación.
4. Si el backup es anterior a operaciones ya aceptadas, compará con la evidencia de red y registros disponibles antes de cualquier reintento. Una restauración antigua puede omitir solicitudes o claves idempotentes y permitir duplicados; la base no se puede reconciliar automáticamente con la red.
5. Volvé a habilitar workers solo después de validar configuración, base y secretos. No borres la copia anterior hasta cerrar la revisión.

## Idempotencia de solicitudes

- Repetir el mismo `Idempotency-Key` UUIDv4 con los mismos datos normalizados y mismo ámbito recupera la misma solicitud; usar la misma clave con datos distintos produce `409`.
- El secreto `BALSEPAY_IDEMPOTENCY_SECRET` debe ser el mismo y estable entre reinicios. Si falta, las creaciones idempotentes devuelven `503`; si se pierde/cambia, no regeneres otra solicitud automáticamente.
- Si la respuesta se pierde o el estado es incierto, conserva la clave del mismo ámbito y consulta/recupera la solicitud. No crees una operación nueva hasta reconciliar la anterior.
- Las operaciones sin `Idempotency-Key` conservan el comportamiento heredado y no ofrecen esta garantía.

## Reintentos de webhooks

- La cola entrega **al menos una vez**, no exactamente una vez. El receptor debe deduplicar por ID de evento de manera transaccional; un `2xx` perdido puede ocasionar una entrega duplicada.
- Los errores de red o respuestas no aceptadas dejan el evento disponible para reintento automático con espera progresiva mientras el worker y la base sigan disponibles. El worker no registra el secreto ni el error remoto completo.
- Revisión manual: inspeccioná evento e intentos autenticados. El endpoint `/api/v1/webhook-events/{id}/retry` solo programa el evento existente; `202` no confirma recepción, `409` indica lease activo y `404` evento inexistente. Puede reenviar incluso un evento previamente aceptado, así que usalo solo tras evaluar duplicación en el receptor.
- No cambies destino o payload para “arreglar” un evento pendiente por el endpoint de retry. Corrige la configuración del operador y confirma autenticidad, idempotencia y salud del receptor antes de reactivar entregas.

## Documentación relacionada

- [API Testnet: idempotencia, webhooks y copia de SQLite](API-TESTNET.md)
- [Plan de seguridad y ensayo de recuperación](PLAN-SEGURIDAD-Y-PILOTO.md)
- [Registro de verificación de software](TESTNET-VERIFICATION-LOG.md)
