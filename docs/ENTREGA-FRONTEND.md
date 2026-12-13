# BalsePay: entrega inicial del frontend

## Alcance

Este paquete es una **primera entrega**, no el protocolo completo. Incluye conexión con Freighter, selección de Testnet/Mainnet, consulta de saldos, pagos atómicos de XLM a cuentas existentes (montos o porcentajes), memos texto/ID, enlaces y QR de cobro, e historial local con hashes. Los datos de un link se cargan para revisión, sin enviar automáticamente. La lógica de pagos admite activos emitidos, pero la interfaz de esta entrega solo envía y solicita XLM.

**No incluye contrato Soroban, cliente o interfaz de bóveda**, consulta de historial remoto, simulación, ni validación mediante transacciones reales. No utilizar en Mainnet sin pruebas integrales y una revisión de seguridad independiente. Los contratos requieren especial cuidado por la custodia de fondos y deben probarse y auditarse antes de desplegarlos. No se incluyeron contratos sin compilar o sin probar.

## Instalación

Requiere Node.js 22.12 o posterior y npm. Desde la raíz del repositorio:

```sh
cd frontend
npm ci
npm test
npm run build
npm run dev
```

Abrí la dirección que muestra Vite en un navegador con Freighter instalado. Para probar, seleccioná Testnet tanto en la aplicación como en Freighter, conectá una cuenta fondeada con XLM de prueba, y usá otra cuenta Testnet **existente** como destino. Podés obtener XLM de prueba mediante Friendbot, desde la billetera o las herramientas oficiales de Stellar. La comisión y la reserva mínima también requieren XLM disponible. Probá primero con cantidades pequeñas; la ejecución real depende de Horizon, la red y Freighter.

## Seguridad y operación

- Las direcciones, montos, porcentajes y memos se validan antes de crear la transacción. Cada operación comparte una sola transacción atómica, limitada a 100 operaciones. Los porcentajes se convierten a stroops con enteros y el resto se asigna de forma determinista.
- Se muestra el resumen antes de firmar y se verifica la cuenta y passphrase de Freighter. La red y el origen del pago quedan fijados al iniciar el proceso. La comisión es de 100 stroops por operación: puede resultar insuficiente si la red exige más.
- En caso de respuesta ambigua al enviar, se guarda el hash como pendiente y se consulta Horizon una vez. Si sigue sin confirmarse, consultá el explorador antes de reenviar: un fallo de conexión no demuestra que la transacción haya fallado. El historial no se actualiza automáticamente después de cerrar la página.
- El historial queda en `localStorage` de ese navegador; puede borrarse y no reemplaza a la información on-chain. No guarda claves privadas ni XDR firmado. Desconectar en la app no revoca permisos en Freighter.
- Los links y QR contienen datos públicos sin firma. Pueden modificarse; verificá siempre el destino, monto, memo y red antes de aprobar. El concepto es solo descriptivo y no es un memo de Stellar.
- La configuración de RPC se reserva para una futura integración Soroban; esta entrega usa Horizon para operaciones clásicas. Los endpoints públicos pueden tener límites de disponibilidad o cambiar.

## Para subir los archivos

Descomprimí el ZIP en la raíz del repositorio, conservando `frontend/`, `docs/` y `.gitignore`. Si ya existe `frontend/src/types/protocol.ts`, el paquete contiene la misma versión base. No subas `node_modules/`, `dist/`, secretos ni archivos `.env`. Revisá los cambios antes de hacer tu commit.

Commit sugerido: `feat: add initial Stellar payments frontend`

## Actualización de interfaz

El panel renovado adapta la navegación a pantallas pequeñas, separa pagos, cobros y actividad por red, muestra el estado de verificación de Freighter y ofrece acciones de copia con confirmación. El balance XLM mostrado incluye la reserva y obligaciones: no es necesariamente el saldo que se puede enviar. Los demás activos aparecen en el desplegable de la billetera, pero esta interfaz sigue enviando únicamente XLM. Esta actualización no agrega ni audita el contrato de bóveda.

## Portada, tema y CI

La portada conduce a la aplicación y el selector de tema guarda la preferencia clara u oscura en el navegador. Los links de cobro abren directamente la aplicación para facilitar la revisión del pago. El flujo de GitHub Actions se incluye en `.github/workflows/frontend-ci.yml`; también debe copiarse al repositorio. Ver `docs/MISIONES-STELLAR.md` para los pasos de evidencia Testnet y los límites de las pruebas simuladas.
