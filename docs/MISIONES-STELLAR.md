# Misiones Stellar: integración y pruebas

## Misión 02 — integración con Stellar Testnet

El código del proyecto integra pagos de Stellar en `frontend/src/lib/splitPayment.ts`: carga la cuenta con Horizon, construye una transacción con una o más operaciones de pago, solicita la firma a Freighter y la envía a Horizon. La red se selecciona en `frontend/src/config/networks.ts`. La aplicación muestra el hash y un enlace a Stellar Expert en el historial local.

**Estado de la evidencia:** no se ejecutó una transacción real en Testnet desde este entorno y no hay un hash de Testnet para registrar. Los tests automatizados de pagos usan servicios simulados; no son transacciones en la red. Si la misión acepta un enlace a un commit de integración, utilizá el enlace al commit que incluya estos archivos; confirmá los requisitos actuales con los organizadores.

Para obtener evidencia de una transacción real:

1. Instalá dependencias y ejecutá `npm run dev` desde `frontend`.
2. Seleccioná **Testnet** en BalsePay y Freighter. Conectá una cuenta Testnet fondeada con XLM de prueba. El destino debe ser otra cuenta Testnet existente.
3. En Pago al Toque ingresá un monto pequeño, revisá el resumen y aprobá en Freighter. La cuenta debe conservar suficiente XLM para reservas y comisión.
4. Tras confirmar la operación, copiá el hash desde **Actividad reciente** y abrí su enlace de Stellar Expert. Registrá el resultado verificado en `docs/DEPLOYMENT_TXS.md`. No publiques ni compartas tu frase semilla o claves privadas.
5. Si el resultado queda pendiente, verificá el hash en el explorador antes de reintentar. Conservá el enlace real para la entrega.

La disponibilidad de Horizon y Freighter depende del entorno del usuario. No usar Mainnet sin pruebas integrales y revisión de seguridad independiente.

## Misión 03 — pruebas y CI

- `frontend/src/lib/validators.test.ts`: montos, splits y links de cobro.
- `frontend/src/lib/splitPayment.test.ts`: construcción de la transacción, respuesta ambigua y rechazo de XDR modificado con Horizon/Freighter simulados.
- `.github/workflows/frontend-ci.yml`: instala dependencias con `npm ci`, ejecuta `npm run test:coverage` y compila con `npm run build` en cada push y pull request.

Para probar localmente:

```sh
cd frontend
npm ci
npm test
npm run build
```

Para que GitHub Actions lo ejecute, subí **también** la carpeta oculta `.github/workflows` y los archivos de `frontend` (incluido `package-lock.json`) al repositorio; hacé un commit y push y verificá la pestaña **Actions**. Revisá el resultado en GitHub Actions una vez subidos los cambios.

Las pruebas de redes y wallet usan mocks: comprueban la selección de URL/passphrase, no la disponibilidad real de los servicios. El reporte de cobertura se refiere a los módulos instrumentados por estos tests y no valida toda la interfaz ni transacciones reales.

## Evidencia en `main` y pasos siguientes

Las corridas de [Frontend CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/49286021549) y [Vault contract CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/runs/49286021372) pasaron en el mismo commit de `main`, `8004e789fe0674705be4befc56c3cb8368ca3a4a`. La primera puede servir como evidencia de CI para la Misión 03 si los organizadores la aceptan; no se ha verificado el envío del formulario.

Una ejecución verde no equivale a una transacción Testnet. Consultá [TESTNET-GUIA.md](TESTNET-GUIA.md) para realizar el pago de la Misión 02 y verificar su hash real. El despliegue del contrato es una operación distinta y tampoco se ha ejecutado desde este entorno.
