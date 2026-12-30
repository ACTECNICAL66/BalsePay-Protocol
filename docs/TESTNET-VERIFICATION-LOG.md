# Registro de verificación reproducible — Stellar Testnet

**Fecha de ejecución:** 2026-12-13 UTC  
**Ámbito:** pruebas locales y verificaciones de solo lectura/simuladas. No se firmó ni envió ninguna transacción en estas comprobaciones.

## Resultado

- Frontend: `npm test` — **84 archivos, 287 pruebas pasadas**.
- Frontend coverage: `npm run test:coverage` — **exit code 0**. El reporte completo es salida local ignorada; la cobertura global no se presenta aquí como garantía de calidad.
- Frontend build: `npm run build` — **exit code 0** (`tsc -b && vite build`).
- Backend: `npm test` — **64 pruebas pasadas**.
- Evidencia Testnet: `node --check backend/src/server.js`, `node --check scripts/testnet/verify.mjs` y `node --test scripts/testnet/*.test.mjs` — **49 pruebas pasadas**. La verificación explícita `node --test scripts/testnet/evidence-safety.test.mjs` pasó **35 pruebas** de protección de evidencia/salida. Son fixtures/simulaciones; no consultan ni prueban transacciones reales.
- Contrato Rust local: no ejecutado; `cargo` no está instalado en el entorno. El workflow `Vault contract CI` sí define `cargo test --locked`, Clippy y build WASM con Rust 1.92.0/stellar-cli 30.0.1, pero esta ejecución no verifica su resultado remoto.
- Workflows de GitHub Actions en el HEAD `e1715fd3afdfbd684e5b4093a135b9341aa7fdab`: `Vault contract CI`, `Deploy static content to Pages`, `Testnet API CI` y `Frontend CI` aparecen completados con conclusión **success**. Estas ejecuciones corresponden a ese commit base, no incluyen las modificaciones locales de esta entrega. El cambio de contrato no se modificó después de ese HEAD; para declarar los workflows verdes en el commit final deben volver a ejecutarse tras publicarlo.
- Workflows inspeccionados: `backend.yml`, `frontend-ci.yml`, `static.yml`, `vault-ci.yml`. Sus pruebas de app/contrato son automatización; no sustituyen auditoría ni evidencia on-chain.
- `git diff --check`: sin errores de whitespace en esta ejecución.

## Prueba manual adicional reportada por el operador — pago simple E2E

El operador informa que probó un pago simple de extremo a extremo en la red habitual del proyecto (Stellar Testnet) y que el flujo de operación/monitoreo funcionó durante esa prueba. No se compartieron fecha/hora, hash, capturas, versión desplegada, navegador/wallet ni los casos específicos de monitoreo observados. Por eso se registra como **prueba manual reportada**, no como evidencia reproducible o verificación independiente. No permite concluir que se cubrieron rechazos, timeouts, resultados ambiguos, reintentos, restauración ni alertas de producción.

Para fortalecer el registro, agregar luego el hash público Testnet, fecha aproximada y qué mostró el panel/monitor; nunca agregar secretos ni XDR firmado. No repetir un pago para generar evidencia si el resultado anterior no fue conciliado.

## Reproducción

Desde la raíz del repositorio, con Node.js y dependencias instaladas:

```sh
(cd frontend && npm test && npm run test:coverage && npm run build)
(cd backend && npm test)
node --check backend/src/server.js
node --check scripts/testnet/verify.mjs
node --test scripts/testnet/*.test.mjs
git diff --check
```

`verify.mjs` es una utilidad de solo lectura. Sus pruebas automatizadas usan fixtures y no equivalen a una consulta on-chain. Para verificar un hash público concreto, seguir `scripts/testnet/README.md`; esta ejecución no guarda respuestas de Horizon/RPC ni afirma una verificación de red en vivo.

## Límites y seguridad

No incluir claves, seeds, tokens ni variables de entorno privadas en este registro. La evidencia de despliegue Vault, el lote de pagos aportado por el operador y las limitaciones de cada hash se describen por separado en [`DEPLOYMENT_TXS.md`](DEPLOYMENT_TXS.md). El despliegue no demuestra depósito/retiro timelock ni ciclo escrow. Las pruebas de software no son auditoría independiente ni evidencia de una demo continua wallet-to-explorer.
