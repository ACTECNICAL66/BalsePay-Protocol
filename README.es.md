# BalsePay Protocol

[🇬🇧 Read this README in English](README.md)

### Pagos Stellar a varios destinatarios: prepará, revisá y firmá con tu wallet.

**Preparar · Revisar · Aprobar en Freighter · Verificar por hash**

[![Frontend CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/frontend-ci.yml)
[![Testnet API CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/backend.yml/badge.svg)](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/backend.yml)
[![Vault CI](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/vault-ci.yml/badge.svg)](https://github.com/ACTECNICAL66/BalsePay-Protocol/actions/workflows/vault-ci.yml)

> **Para jueces y colaboradores:** empezá por [cómo ejecutar y probar](#ejecutar-en-local) y el [brief de Stellar Hacks: Full Orbit](docs/FULL-ORBIT-SUBMISSION.md). La demo principal es un pago múltiple con Freighter en Testnet, no el contrato Vault.

[🌐 Abrir BalsePay](https://balsepay-protocol.vercel.app/) · [▶ Ver la demo](https://balsepay-protocol.vercel.app/#demo) · [📖 Guía de Testnet](docs/TESTNET-GUIA.md) · [🛡️ Auditoría de preparación para producción](docs/PRODUCTION-READINESS-AUDIT.md) · [🏁 Pack Full Orbit](docs/FULL-ORBIT-SUBMISSION.md) · [📝 Borrador BUIDL DoraHacks](docs/FULL-ORBIT-DORAHACKS-DRAFT.md) · [🎬 Guion demo](docs/FULL-ORBIT-DEMO-SCRIPT.md) · [🧑‍💻 Developer Hub](docs/DEVELOPER-HUB.md)

> **Importante:** comenzá en **Testnet**. Mainnet opera con activos reales. BalsePay no solicita ni almacena frases semilla o claves privadas: Freighter presenta la operación y solicita la firma. La app incluye integraciones de cliente experimentales para timelock XLM y escrow USDC SAC. El Vault figura desplegado en Stellar Expert Testnet, pero el despliegue no demuestra el ciclo de vida de esos flujos. El contrato y las integraciones siguen sin auditoría y no deben usarse con fondos reales.

## Evidencia on-chain de Testnet

- **Vault Contract ID:** [CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F en Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F). El explorador muestra que fue creado desde el WASM cuyo hash es `6758620b27da60803b64bad50b97fcd6c0e1131e5753c290ffa152555063ca56`.
- **Transacción de creación:** [597374048354d58374761a42268f07080e297e9bbd2e03648ce0ef2ef2321758](https://stellar.expert/explorer/testnet/tx/597374048354d58374761a42268f07080e297e9bbd2e03648ce0ef2ef2321758). **Carga del WASM:** [0670b016be5d4c3d2189b3912169b63d2f7aa96adc1b51a5e7cc7a4967212c34](https://stellar.expert/explorer/testnet/tx/0670b016be5d4c3d2189b3912169b63d2f7aa96adc1b51a5e7cc7a4967212c34). Ambas figuran exitosas en Stellar Expert Testnet.
- **Límite de la evidencia:** estas transacciones prueban carga del WASM y creación del contrato; no demuestran un depósito timelock, retiro ni operación de escrow. El operador confirma que la fecha 27 dic 2026 que muestra Stellar Expert es correcta para este despliegue.

## El problema que abordamos

Enviar varios pagos o pedir un cobro en Stellar puede requerir copiar direcciones, revisar importes y cambiar entre herramientas. BalsePay reúne la preparación de pagos, solicitudes compartibles y revisión de actividad en una interfaz web. La persona usuaria conserva el control de cada firma.

## Funciones principales

- **Pago al Toque:** preparar un pago a varios destinatarios en una sola transacción Stellar, con importes definidos o reparto porcentual. La app permite hasta 100 destinatarios y muestra una revisión antes de pedir la firma. Si una dirección aparece repetida, marca las filas y exige confirmación explícita; nunca combina pagos en silencio.
- **Quick-Fill de texto:** parser local y determinista que convierte líneas con direcciones Stellar G… y montos en filas editables. No es un modelo IA, no asigna nombres/identidades, no firma ni envía. Las filas siguen sujetas a duplicados, límites locales, trustlines y revisión Freighter.
- **API HTTP 402 para agentes:** `POST /api/agent/batch-intent` arma en Testnet un XDR de lote sin firmar y responde `402 Payment Required`; después puede validar un hash real en Horizon contra cuenta, memo, activo y operaciones. No es pago autónomo, no custodia ni firma claves, y no es un facilitador x402 completo.
- **Reglas locales de pago:** opcionalmente, bloquear un lote por monto máximo, máximo por destinatario, presupuesto diario o destinos permitidos. Se aplican a Pago al Toque y sus borradores del copiloto antes de abrir Freighter; el gasto diario se calcula con los recibos recientes guardados en ese navegador. Solo consideran el monto enviado, no la comisión de red; no son límites on-chain, no incluyen otras wallets/dispositivos y el usuario puede modificarlas.
- **Preflight de lotes:** revisa trustlines exactas (activos emitidos en Testnet), comisión sugerida de Horizon, políticas locales y duplicados. Permite descargar un manifiesto JSON con fecha UTC, resultados por destinatario, estimación y límites de la comprobación. No es una simulación de inclusión ni evidencia de pago: no firma, envía ni produce hash on-chain.
- **Mini reto educativo:** quiz local de seguridad de tesorería sobre trustlines, errores de consulta y diferencias entre simulación y evidencia. No conecta a la red, no entrega premios ni sube puntajes.
- **Solicitudes de cobro:** crear enlaces o códigos QR con los datos de una solicitud. Compartir una solicitud **no transfiere fondos**; quien paga debe revisar y firmar la transacción desde su wallet.
- **Bóveda timelock XLM (experimental):** el depositante puede preparar `deposit_timelock(depositor, beneficiary, token_address, nonce, amount, unlock_timestamp)`. El token se bloquea en el contrato; solo el beneficiario registrado puede firmar `withdraw(depositor, nonce)` desde el tiempo de desbloqueo del ledger. La app consulta por cuenta + nonce. No hay hitos, retiro parcial ni recuperación administrativa; TTL/archival pueden afectar acceso.
- **Escrow USDC SAC (experimental):** `create_escrow` recibe un SEP-41/SAC en Testnet; el comprador autoriza `release_escrow` al vendedor o `refund_escrow` desde el deadline si sigue pendiente. No acepta XLM nativo ni USDC clásico, no hay árbitro, prueba de entrega ni liberación automática. Ambos flujos requieren IDs Testnet verificados y aprobación manual en Freighter; no los uses con fondos reales.
- **Conexión de wallet y selección de red:** conectar Freighter, comprobar que su red coincida con la seleccionada y consultar saldos. Antes de firmar, la comisión sugerida por operación usa la distribución reciente P70/base fee de Horizon y se multiplica por las operaciones del lote; es una estimación, no el cargo final. Freighter muestra la transacción que se firmará.
- **Actividad de red y recibos locales:** consultar pagos por cuenta en Horizon con filtros de fecha, activo y estado, paginación y enlaces a Stellar Expert. Se presenta en un panel separado de los recibos locales del navegador; Horizon solo aporta las operaciones de pago de la consulta y depende de su disponibilidad.
- **Plantillas privadas:** guardar hasta 30 borradores de pagos en el almacenamiento local del navegador y cargarlos luego, sin cambiar red automáticamente, firmar ni enviar. Revisá de nuevo todos los datos antes de abrir Freighter.
- **Cuenta y accesos personalizados:** la cartera muestra cuándo se actualizaron los balances, un enlace de cuenta al explorador, búsqueda y orden de activos y un gráfico opcional basado únicamente en observaciones guardadas localmente. No representa un historial continuo del ledger. Los accesos rápidos se pueden reordenar en este navegador.
- **Recibos:** abrir el hash en Stellar Expert y volver a consultar el estado en Horizon/RPC. Los pagos múltiples ofrecen exportación CSV con una fila por destinatario, hash, importe, estado atómico del lote y metadatos de fee/fecha UTC solo cuando Horizon los proporciona. También se puede compartir un enlace de recibo que consulta el hash y las operaciones públicas en Horizon sin depender del historial local del navegador. Esa respuesta no prueba el propósito comercial del pago.
- **Mercado:** explorar activos, gráfico de velas Binance Spot del activo seleccionado y libro público de órdenes para símbolos compatibles. Las velas usan WebSocket con reconexión y respaldo REST cada 3 segundos cuando el flujo no está disponible. La tabla, los indicadores y las tendencias de 7 días de CoinGecko son referencias periódicas, no un feed en tiempo real. Ninguno equivale a una cotización ejecutable ni a liquidez del SDEX Stellar.
- **Copiloto local y Developer Hub:** preparar borradores, analizar solicitudes SEP-7, gestionar alias localmente y probar utilidades de desarrollo. El copiloto no tiene acceso a claves privadas y no firma ni envía transacciones.
- **Experiencia accesible:** interfaz adaptable a móvil, temas claro/oscuro y demo con subtítulos y transcripción. La demo interactiva de lote es local y se identifica como simulación; no es Testnet, no genera hash y no se guarda como pago.

La portada está disponible en español e inglés. El panel de la aplicación, el checkout y la documentación están principalmente en español.

## Demo y capturas

La demo web incluye un recorrido narrado, subtítulos y transcripción. Es una demostración de interfaz y **no representa por sí sola una transacción real**.

**Portada**

![Portada de BalsePay](docs/capturas/portada.webp)

**Panel de cuenta y activos**

![Panel de cuenta de BalsePay, con la wallet aún desconectada](docs/capturas/panel.webp)

La captura muestra el estado sin wallet conectada; los balances reales aparecen al conectar Freighter. Las capturas ilustran la interfaz y no prueban que se haya confirmado un pago.

## Ejecutar en local

### Requisitos

- Git.
- Node.js **22.22.3** (o Node 22.13+) y npm. `.nvmrc` fija la versión base de desarrollo/CI; con nvm, ejecutá `nvm use` desde la raíz.
- Freighter en un navegador compatible solo si querés conectar una wallet. Para explorar la interfaz no hace falta.

### Instalación

```bash
git clone https://github.com/ACTECNICAL66/BalsePay-Protocol.git
cd BalsePay-Protocol/frontend
npm ci
npm run dev
```

Abrí la URL local que informe Vite (normalmente `http://localhost:5173`). Para detener el servidor, usá `Ctrl+C`.

### Probar un pago en Testnet

1. Elegí **Testnet** tanto en BalsePay como en Freighter.
2. Conectá una cuenta de prueba con fondos Testnet y usá una dirección destinataria válida.
3. Revisá red, activo, importe, destinatario, memo y comisión antes de aprobar en Freighter.
4. Tras el envío, guardá el hash y consultalo en el explorador. Si el estado queda pendiente o falla la comunicación, **comprobá el hash antes de intentar de nuevo**.

La integración de Freighter permite firmar operaciones con la wallet; las pruebas automatizadas no sustituyen una prueba manual con cuentas y fondos de Testnet. Seguí la [guía paso a paso](docs/TESTNET-GUIA.md). No pegues claves privadas, frases semilla ni secretos en la app, el repositorio o un issue.

## Pruebas y compilación

Desde `frontend/`:

```bash
npm test               # Suite de pruebas frontend
npm run test:coverage  # Cobertura
npm run build          # TypeScript y build de producción en dist/
npm run preview        # Previsualizar el build local
```

Desde la raíz, las pruebas del verificador de evidencia de Testnet son:

```bash
node --test scripts/testnet/*.test.mjs
```

El verificador es **de solo lectura**. Sus pruebas usan mocks y verifican el tratamiento de respuestas; no envían transacciones ni demuestran actividad on-chain.

## Arquitectura del flujo de pago

```mermaid
flowchart LR
    U[Persona usuaria] -->|Prepara y revisa| APP[App web BalsePay]
    APP -->|Solicita conexión y firma| W[Freighter]
    W -->|Devuelve transacción firmada| APP
    APP -->|Envía XDR firmado y consulta estado| H[Horizon]
    H <--> S[Red Stellar]
    APP -->|Hash y enlace| E[Stellar Expert]
    APP -->|Comparte datos de solicitud| QR[Enlace o QR]
```

BalsePay prepara la operación; Freighter solicita aprobación y firma; la app envía la transacción firmada a Horizon y consulta su resultado. Un estado local o un evento de notificación no reemplaza la verificación del hash en la red. Los enlaces y QR son solicitudes, no transferencias.

## Límites y estado del proyecto

- El producto web está en desarrollo. **Empezá en Testnet** y revisá cada operación en Freighter.
- La demo y los datos de ejemplo no son pagos reales ni evidencia on-chain.
- El Developer Hub contiene herramientas locales y simuladores; no los confundas con servicios de producción ni con eventos reales.
- La API/checkout de Testnet es un prototipo con backend y configuración propios. La web estática por sí sola no habilita el backend; no está lista para producción. Consultá [API Testnet](docs/API-TESTNET.md), [plan de seguridad y piloto](docs/PLAN-SEGURIDAD-Y-PILOTO.md) y [ensayo Testnet](docs/DEMO-TESTNET-REAL.md).
- Los clientes de timelock XLM y escrow USDC SAC Soroban están conectados en el código. El Vault está desplegado en Testnet (Contract ID y hashes en la tabla de evidencia), pero no hay transacciones registradas que demuestren el ciclo de vida funcional de esos flujos. Son experimentales y no auditados; no uses fondos reales. Más información: [contrato de bóveda](contracts/vault/README.md).
- El operador aportó evidencia de un pago web exitoso de 1 XLM en Stellar Testnet; el hash y el alcance de esa evidencia están en el [registro de transacciones](docs/DEPLOYMENT_TXS.md). No es una auditoría ni demuestra preparación para Mainnet.
- No afirmamos despliegues ni transacciones que no estén documentados. El registro distingue evidencia aportada por el operador de verificaciones independientes; consultá también el [plan de Testnet](docs/ESCROW-TESTNET.md).
- La app puede conectarse a Mainnet; eso no significa que el proyecto esté auditado o sea apto para custodiar fondos.

## Estructura del repositorio

| Ruta | Contenido |
| --- | --- |
| `frontend/` | Aplicación React/TypeScript, landing, pagos, checkout y demo. |
| `frontend/src/config/` | Redes Stellar, endpoints y passphrases. |
| `frontend/src/lib/` | Wallet, validaciones, pagos, solicitudes y utilidades. |
| `backend/` | API y servicios del prototipo de checkout Testnet. |
| `contracts/vault/` | Contrato Soroban experimental y pruebas. |
| `scripts/testnet/` | Verificador de evidencia de solo lectura y pruebas. |
| `docs/` | Guías, límites, seguridad, demo y registro de evidencia. |

## Documentación

- [Guía de Testnet](docs/TESTNET-GUIA.md)
- [Guion de demo](docs/DEMO-GUION.md)
- [API y checkout Testnet](docs/API-TESTNET.md)
- [Developer Hub y limitaciones](docs/DEVELOPER-HUB.md)
- [Plan de seguridad y piloto](docs/PLAN-SEGURIDAD-Y-PILOTO.md)
- [Registro de transacciones y despliegues](docs/DEPLOYMENT_TXS.md)
- [Registro reproducible de verificación Testnet](docs/TESTNET-VERIFICATION-LOG.md)
- [Runbook de recuperación operativa](docs/RECUPERACION-OPERATIVA.md)
- [Fallback de demo para Testnet/RPC lento](docs/DEMO-FALLBACK.md)

## Para contribuir

1. Creá una rama desde `main`.
2. Instalá las dependencias con `npm ci` desde `frontend/`.
3. Antes de proponer cambios, ejecutá `npm test`, `npm run build` y `git diff --check`.
4. Para cambios relacionados con pagos, agregá pruebas de validación y estados de error. No incluyas claves, semillas, datos privados ni transacciones no verificadas.

Proyecto de Alejandro Cantón ([@ACTECNICAL66](https://github.com/ACTECNICAL66)) para **Ship It Argentina: Builder Challenge (BAF × Stellar)**.
