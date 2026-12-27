# Despliegue separado: Vercel (frontend) + Render/Railway (API comunitaria)

Guía de configuración, no evidencia de un despliegue ya realizado. Requiere configurar valores reales en los paneles de cada proveedor y probar el origen resultante.

## API backend en Render

1. Crear un servicio Node desde el repositorio con raíz `backend`, runtime Node `22.13.x` (rango requerido por `backend/package.json`) y comando de inicio `npm start`.
2. Configurar variables en el panel de Render, no en Git:
   - `HOST=0.0.0.0`
   - `PORT` según lo provea el runtime (la aplicación acepta `PORT`)
   - `BALSEPAY_API_KEY`: secreto aleatorio adecuado para la API; no usar el placeholder del ejemplo.
   - `BALSEPAY_IDEMPOTENCY_SECRET`: clave aleatoria distinta, estable entre reinicios.
   - `BALSEPAY_DB_PATH=/var/data/balsepay.sqlite` (ajustar al mount path real).
   - `BALSEPAY_COMMUNITY_ORIGIN=https://<dominio-vercel-real>`: origen exacto, sin ruta ni slash final. No copiar literalmente el marcador.
3. Adjuntar un disco persistente de Render en el mount path usado por `BALSEPAY_DB_PATH`. SQLite en filesystem efímero pierde los datos al reemplazar el servicio. Restringir escrituras y permisos del archivo; no compartir un mismo archivo SQLite entre réplicas concurrentes.
4. Usar HTTPS y probar `GET /api/chat`, el challenge de wallet, `POST /api/profile` y `POST /api/chat` desde el origen del frontend. No desactivar CORS para “arreglar” un fallo: comparar scheme, host y puerto exactos. Comprobar logs sin imprimir claves ni payloads privados.

## Alternativa: Railway para la API

Usá un servicio Node con root `backend`, start command `npm start`, `HOST=0.0.0.0`, `PORT` provisto por Railway y las mismas variables secretas/CORS descriptas arriba. Adjuntá un Volume persistente y configura `BALSEPAY_DB_PATH` dentro del mount path real; verificá escritura/lectura después de restart y redeploy. No asumas que el filesystem de la app es persistente. Configurá `BALSEPAY_COMMUNITY_ORIGIN` con el dominio HTTPS final de Vercel, sin path ni wildcard.

## Frontend en Vercel

1. Crear un proyecto con raíz `frontend` y build `npm run build` (salida `dist`).
2. Configurar `VITE_COMMUNITY_API_BASE=https://<dominio-api-render-real>` como variable pública de build. Usar el origen HTTPS exacto publicado por Render. `VITE_` no es un lugar para secretos.
3. Configurar opcionalmente `VITE_SOROBAN_CONTRACT_ID` solo si el ID del Vault fue obtenido de un despliegue real y verificado. No completar por inferencia ni usar un ID de ejemplo. La variable no despliega ni demuestra que el Vault está auditado.
4. Desplegar y revisar Network/Console: requests al backend deben ir al dominio configurado, responder CORS para el origen Vercel y aceptar solicitudes firmadas. Confirmar específicamente que no se filtran `BALSEPAY_API_KEY`, `BALSEPAY_IDEMPOTENCY_SECRET` ni `GEMINI_API_KEY` en los assets Vite.

## Configuración local

- Frontend: copiar `frontend/.env.example` a un archivo local no versionado. Sin API base, Vite usa el proxy `/api` de desarrollo; definir `BALSEPAY_API_PROXY` si la API local no escucha en `127.0.0.1:8787`.
- Backend: copiar `backend/.env.example` a un archivo local no versionado. Para probar CORS con dos orígenes locales, establecer `BALSEPAY_COMMUNITY_ORIGIN` al origen exacto del navegador.
- No registrar credenciales, claves privadas, semillas, XDR firmados ni bases SQLite en el repositorio.

La comunidad consulta el backend con polling cada 8 segundos; no es tiempo real. Las firmas SEP-53 y los nonces autentican operaciones de perfil y publicaciones, pero no certifican la veracidad del contenido. Testnet es una red de pruebas; Friendbot entrega XLM de prueba sujeto a límites/disponibilidad y no financia activos emitidos automáticamente.
