# Misiones Stellar: integración y pruebas

## Misión 02 — integración con Stellar Testnet

El código del proyecto integra pagos de Stellar en `frontend/src/lib/splitPayment.ts`: carga la cuenta con Horizon, construye una transacción con una o más operaciones de pago, solicita la firma a Freighter y la envía a Horizon. La red se selecciona en `frontend/src/config/networks.ts`. La aplicación muestra el hash y un enlace a Stellar Expert en el historial local.

**Estado de la evidencia:** no se ejecutó una transacción real en Testnet desde este entorno y no hay un hash de Testnet para registrar. Los tests automatizados de pagos usan servicios simulados; no son transacciones en la red. Tampoco se hizo un commit de esta entrega: si la misión acepta un enlace a un commit de integración, subí los archivos y utilizá el enlace al commit que los incluya; confirmá los requisitos actuales con los organizadores.

Para obtener evidencia de una transacción real:

1. Instalá dependencias y ejecutá `npm run dev` desde `frontend`.
2. Seleccioná **Testnet** en BalsePay y Freighter. Conectá una cuenta Testnet fondeada con XLM de prueba. El destino debe ser otra cuenta Testnet existente.
3. En Pago al Toque ingresá un monto pequeño, revisá el resumen y aprobá en Freighter. La cuenta debe conservar suficiente XLM para reservas y comisión.
4. Tras confirmar la operación, abrí el comprobante desde **Actividad reciente** y copiá su enlace de Stellar Expert. No publiques ni compartas tu frase semilla o claves privadas.
5. Si el resultado queda pendiente, verificá el hash en el explorador antes de reintentar. Conservá el enlace real para la entrega.

La disponibilidad de Horizon y Freighter depende del entorno del usuario. No usar Mainnet sin pruebas integrales y revisión de seguridad independiente.

## Misión 03 — pruebas y CI

- `frontend/src/lib/validators.test.ts`: montos, splits y links de cobro.
- `frontend/src/lib/splitPayment.test.ts`: construcción de la transacción, respuesta ambigua y rechazo de XDR modificado con Horizon/Freighter simulados.
- `.github/workflows/frontend-ci.yml`: instala dependencias con `npm ci`, ejecuta `npm test` y compila con `npm run build` en cada push y pull request.

Para probar localmente:

```sh
cd frontend
npm ci
npm test
npm run build
```

Para que GitHub Actions lo ejecute, subí **también** la carpeta oculta `.github/workflows` y los archivos de `frontend` (incluido `package-lock.json`) al repositorio; hacé un commit y push y verificá la pestaña **Actions**. El workflow está configurado, pero todavía no corrió en GitHub hasta que se suba. No se ha hecho un commit ni push automático de estos cambios.
