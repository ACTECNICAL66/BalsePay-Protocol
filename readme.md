# BalsePay Protocol

**Pagos múltiples, cobros QR/SEP-7 y análisis de mercado en Stellar.** BalsePay es una interfaz web en desarrollo para preparar pagos de XLM a varias cuentas, compartir solicitudes de cobro y explorar activos y cotizaciones. La firma permanece bajo control de la persona usuaria en Freighter.

[Probar la aplicación](https://balsepay-protocol.vercel.app/) · [Ver la demo](https://balsepay-protocol.vercel.app/#demo) · [Guía de Testnet](docs/TESTNET-GUIA.md)

> **Estado del proyecto:** la app permite seleccionar Testnet o Mainnet y usa Freighter para la firma. Empezá en **Testnet** con fondos de prueba. La demostración usa datos de ejemplo y no muestra una transacción real. El contrato de bóveda es experimental, no está auditado ni integrado en la app y no tiene un despliegue verificado documentado. No lo uses con fondos reales.

## Así se ve

**Portada**

![Portada de BalsePay con una presentación de la app y el botón para abrirla](docs/capturas/portada.webp)

**Panel de pagos**

![Panel de BalsePay en Testnet, con Freighter sin conectar y formularios para enviar y cobrar](docs/capturas/panel.webp)

Las capturas muestran la interfaz, no una transacción confirmada. En la [demo de la web](https://balsepay-protocol.vercel.app/#demo) hay un recorrido narrado, subtítulos y transcripción.

## ¿Qué podés hacer?

- **Pago al Toque:** preparar envíos de XLM a hasta 100 destinatarios, por montos exactos o porcentajes. La app construye una transacción Stellar con una operación de pago por destinatario.
- **Cobro rápido:** con la billetera conectada, crear un enlace o QR que comparte los datos de una solicitud. El enlace no mueve fondos por sí solo.
- **Tu billetera:** conectar Freighter, verificar que su red coincida con la elegida y consultar el balance.
- **Actividad reciente:** consultar el historial guardado en el navegador y abrir las transacciones en Stellar Expert. El historial local no reemplaza la consulta en red.
- **Mercado interactivo:** explorar activos, selector de instrumentos y gráficos de velas con indicadores; los datos de mercado son informativos y no representan un precio ejecutable.
- **Copiloto local:** consultar cotizaciones, preparar borradores, interpretar SEP-7, usar alias guardados en la agenda y revisar advertencias de Horizon. No accede a claves privadas ni firma o envía transacciones.
- **Interfaz accesible:** usar temas claro y oscuro, navegación móvil y subtítulos o transcripción de la demo.

## Ejecutar en local

### Requisitos

- Git y **Node.js 22.12 o superior**, con npm. Se probó con Node 22 y npm 10.
- Para explorar la interfaz no necesitás una billetera. Para conectar y firmar, instalá [Freighter](https://www.freighter.app/) en un navegador compatible.
- Para una prueba de pago real en Testnet necesitás cuentas de prueba válidas, fondos de prueba y conexión a Horizon. No se requieren claves privadas en el repositorio ni archivos `.env` para iniciar la interfaz.

### Paso a paso

```bash
# 1. Cloná el repositorio
git clone https://github.com/ACTECNICAL66/BalsePay-Protocol.git

# 2. Entrá al frontend
cd BalsePay-Protocol/frontend

# 3. Instalá las dependencias fijadas en package-lock.json
npm ci

# 4. Iniciá el servidor de desarrollo
npm run dev
```

Abrí en el navegador la **Local URL** que indique Vite, normalmente `http://localhost:5173/`. Si el puerto está ocupado, Vite indicará otro. Hacé clic en **Abrir app** para explorar el panel. Para detener el servidor, presioná `Ctrl+C` en la terminal.

### Probar con Freighter en Testnet

1. Elegí **Testnet** en la app y configurá la misma red en Freighter.
2. Conectá tu billetera. Para enviar, usá una cuenta de prueba con XLM de prueba y cuentas destinatarias válidas. Consultá la [guía de Testnet](docs/TESTNET-GUIA.md).
3. Ingresá direcciones y montos; revisá el resumen, la red y la comisión. Al continuar, Freighter pide autorización de firma.
4. Si se confirma, consultá el hash y el resultado en el explorador. Si queda pendiente o hay un error de comunicación, **verificá el hash antes de volver a enviar**.

**Mainnet usa activos reales.** No compartas frases semilla ni claves privadas; no firmes operaciones que no entiendas.

### Pruebas y compilación

Desde `frontend/`:

```bash
npm test               # Pruebas unitarias
npm run test:coverage  # Pruebas con cobertura
npm run build          # TypeScript + compilación de producción en dist/
npm run preview        # Sirve el build localmente después de compilar
```

Las pruebas del verificador de evidencia se ejecutan desde la raíz con `node --test scripts/testnet/*.test.mjs`. Los mocks de estas pruebas no prueban una operación on-chain.

## ¿Cómo se conecta con Stellar?

```mermaid
flowchart LR
    U[Persona usuaria] -->|Ingresa pago o solicitud| APP[App web BalsePay]
    APP -->|Solicita acceso y firma| W[Freighter]
    W -->|Transacción firmada| APP
    APP -->|Consulta cuenta y envía transacción| H[Horizon: Testnet o Mainnet]
    H --> S[Red Stellar]
    S --> H
    H -->|Estado y ledger| APP
    APP -->|Enlace de transacción| E[Stellar Expert]
    APP -->|Solicitud para compartir| QR[Enlace o QR]
```

La app valida los datos y prepara la transacción; Freighter solicita la aprobación y firma. Horizon recibe la transacción firmada y la envía a Stellar. El QR es una solicitud para compartir, no una transferencia. El prototipo Soroban de bóveda vive por separado y **no participa en este flujo web**.

## Estructura del repositorio

| Ruta | Contenido |
| --- | --- |
| `frontend/` | App React/TypeScript, estilos, integración con Freighter y demo. |
| `frontend/src/config/` | Endpoints y passphrases de las redes. |
| `frontend/src/lib/` | Validación, billetera, pagos y solicitudes de cobro. |
| `contracts/vault/` | Prototipo experimental de bóveda Soroban y sus pruebas. |
| `scripts/testnet/` | Verificador de evidencia de solo lectura y pruebas con mocks. |
| `docs/` | Guías de Testnet, demo, despliegue y registro de evidencia. |

## Estado y límites

- La interfaz envía **XLM**; no ofrece una pantalla de bóveda ni invoca el contrato experimental.
- Las pruebas automatizadas y la demo de interfaz **no sustituyen** una transacción Stellar real ni una auditoría.
- El estado de evidencia documentado está en [registro de transacciones](docs/DEPLOYMENT_TXS.md); no se deben presentar hashes o despliegues no verificados.
- Más detalles del contrato, sus riesgos y pruebas en [contracts/vault/README.md](contracts/vault/README.md).

---

Proyecto de Alejandro Cantón ([@ACTECNICAL66](https://github.com/ACTECNICAL66)) para *Ship It Argentina: Builder Challenge (BAF × Stellar)*.

## Developer Hub

El panel incluye un laboratorio local para crear y analizar solicitudes SEP-7, explorar activos, mantener una agenda y simular firmas de eventos. No envía webhooks ni acredita pagos; Freighter sigue siendo la única wallet integrada directamente y la bóveda permanece experimental. Consultá la [guía y limitaciones](docs/DEVELOPER-HUB.md).

### API y checkout Testnet (prototipo)

La primera fase añade una API local con SQLite y un checkout para solicitudes XLM Testnet. El operador reportó un ensayo y una consulta de la transacción y operación en Horizon con valores coincidentes; sus datos y límites figuran en el [registro de transacciones](docs/DEPLOYMENT_TXS.md), aún sin consulta desde este entorno ni contraste mediante otro proveedor. **El sistema no está listo para producción**. Instrucciones, contrato y límites: [API Testnet](docs/API-TESTNET.md). Para repetir la prueba con una versión compatible de Node, consultá [ensayo Testnet](docs/DEMO-TESTNET-REAL.md); para riesgos y requisitos pendientes, [plan de seguridad y piloto](docs/PLAN-SEGURIDAD-Y-PILOTO.md).

La landing ofrece acceso al centro de operaciones de la API propia y un laboratorio visual ASCII decorativo, sin estado real de red. El centro requiere configurar el backend y el proxy descritos en la guía; una web estática por sí sola no habilita la API. Para respaldo local consistente de SQLite, consultá la sección de copias de la guía.

La página de inicio está disponible en español e inglés desde el selector del encabezado. La aplicación, el checkout, el centro de operaciones, el video y la documentación siguen en español. La preferencia de la landing se guarda en el navegador cuando el almacenamiento está disponible. La evaluación de mercado y sus límites están en [Evaluación competitiva](docs/EVALUACION-COMPETITIVA.md).
