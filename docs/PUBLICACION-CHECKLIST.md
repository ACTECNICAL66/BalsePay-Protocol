# Lista de preparación para publicar

## Alcance

La web y las herramientas de pago son experimentales. La API y el checkout son **solo Stellar Testnet**. Hay una transacción y operación consultadas en Horizon por el operador, sin contraste mediante otro proveedor: ver [registro](DEPLOYMENT_TXS.md). No hay auditoría de seguridad. No usar fondos reales.

## Antes de integrar los cambios

- Revisar el diff y ejecutar `npm ci && npm test && npm run build` en `frontend/` y `npm ci && npm test` en `backend/` con Node 22.13 o posterior de la serie 22.
- Revisar la configuración de GitHub Pages/Vercel: se publica el build del frontend, no las carpetas `backend/`, bases SQLite, secretos ni archivos de trabajo.
- Verificar que el sitio desplegado marque Testnet y no prometa operaciones productivas. El frontend estático no hace funcionar por sí solo la API.
- Preparar una vista previa de la rama y comprobar en móvil, escritorio y teclado los enlaces, el idioma y las advertencias.
- No incluir `.env`, claves, bases SQLite, respaldos ni tokens de checkout en el repositorio ni en recursos públicos. Revisar los archivos que se van a añadir antes de confirmar.

## Para habilitar la API en un entorno controlado de pruebas

Consultar [API-TESTNET.md](API-TESTNET.md). Requiere proceso Node, almacenamiento SQLite persistente y privado, HTTPS y proxy de `/api` del mismo origen. Vercel estático no proporciona ese almacenamiento ni un worker persistente automáticamente. Configurar secretos en el proveedor, nunca en el frontend. Desactivar el detector por defecto y no habilitar webhooks en redes no confiables: aunque hay mitigaciones SSRF experimentales, faltan aislamiento de red, revisión independiente y seguridad productiva.

## Validación y vuelta atrás

1. Ejecutar una transacción **Testnet** controlada solo cuando se disponga de una wallet y fondos de prueba; verificar el hash en Horizon y registrar evidencia sin secretos.
2. Probar la creación, lectura y verificación del checkout y las condiciones de error en un entorno aislado.
3. Guardar una referencia al despliegue anterior y comprobar el procedimiento de rollback del proveedor antes de promover cambios.
4. Mantener copias de SQLite fuera del repositorio y cifradas mediante herramientas externas; el comando de backup del proyecto **no cifra**.

No se ha desplegado esta versión ni habilitado un backend público mediante esta lista.
