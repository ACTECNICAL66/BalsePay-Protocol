# BalsePay Protocol — descripción para Stellar Hacks: Full Orbit

## Resumen corto

BalsePay ayuda a equipos y comunidades a preparar varios pagos Stellar en un solo lote, revisar cada destino e importe, aprobar explícitamente en Freighter y verificar después las operaciones públicas por hash. Es una interfaz abierta enfocada en Testnet; la firma permanece bajo control de la wallet del usuario.

## Problema

Organizadores de comunidades, equipos pequeños y trabajadores independientes suelen distribuir fondos entre varias personas. Preparar cada transferencia por separado multiplica los pasos de revisión y aumenta la posibilidad de errores al copiar direcciones, importes, activos o memos.

## Solución

BalsePay concentra el recorrido en una interfaz web: permite añadir destinatarios, pegar una lista o importar CSV/TSV; muestra un resumen del lote; ofrece comprobaciones previas de datos; y solicita que el usuario revise y autorice la transacción desde Freighter. Después, el usuario puede consultar públicamente el resultado y las operaciones de Stellar usando el hash.

La propuesta no es automatizar la custodia ni firmar por el usuario. BalsePay no solicita ni guarda frases semilla o claves privadas. Los pagos solo se envían después de una aprobación explícita en la wallet.

## Flujo demostrado

1. Preparar un lote de pagos en Stellar Testnet.
2. Revisar destinatarios, cantidades, activo y red.
3. Aprobar explícitamente en Freighter.
4. Consultar el resultado y las operaciones de pago mediante el hash público.

## Evidencia en Stellar Testnet

Stellar Expert muestra esta transacción como exitosa:

- Hash: `b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df`
- Red: Stellar Testnet
- Estado: Successful · Ledger `6459921`
- Tres pagos XLM a dos destinos: 10 y 2 XLM a `GAVA…XDUK`; 5 XLM a `GBUG…XWHR`.
- Explorador: https://stellar.expert/explorer/testnet/tx/b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df
- Procedencia: ejecución reportada por el operador y corroborada en la página pública del explorador. Esto demuestra esta ejecución en Testnet; no es auditoría independiente, prueba de finalidad comercial ni validación de Mainnet.

## Qué aporta a Stellar

BalsePay combina en una experiencia clara la preparación de pagos múltiples, la aprobación en una wallet de Stellar y la verificación posterior de operaciones públicas. Su foco es la transparencia del flujo y la reducción de pasos repetitivos para equipos y comunidades, incluyendo usuarios hispanohablantes. No afirmamos que el pago múltiple por sí solo sea una innovación inédita ni que hayamos demostrado product-market fit.

## Video

Borrador visual MP4: [BalsePay-Full-Orbit-Demo.mp4](https://drive.google.com/file/d/1XfEkKBU2Zs9yZU4uYS8YpZMQIpQa5PM5/view) (25 s, 1280×720, sin audio). Presenta el flujo, la evidencia Testnet y las salvaguardas. Es una pieza de placas y captura de historial del operador, no una grabación continua de la aplicación. El archivo de Drive tiene acceso de lector para cualquiera con el enlace y no es descubrible en búsquedas. Una captura real del flujo en pantalla sería una demostración más sólida.

## Arquitectura y ejecución

- Frontend: React + TypeScript; preparación del lote y experiencia de revisión.
- Wallet: Freighter mantiene la custodia y solicita autorización explícita.
- Evidencia: consultas de solo lectura a datos públicos de Stellar mediante Horizon/visor de transacciones.
- Contratos: la bóveda Soroban es experimental, no auditada y no forma parte de la demo ni se presenta como desplegada.

Para ejecutar el frontend desde un clon limpio se requiere Git, Node.js 22.22.3 (o Node 22.13+) y npm:

```bash
git clone https://github.com/ACTECNICAL66/BalsePay-Protocol.git
cd BalsePay-Protocol/frontend
npm ci
npm run dev
```

Para reproducir un flujo de wallet, selecciona Testnet tanto en BalsePay como en Freighter y usa cuentas y activos de prueba. Revisa en Freighter cada detalle antes de aprobar. Nunca introduzcas frases semilla o claves privadas en BalsePay.

## Estado y límites

BalsePay es un prototipo para Testnet, no un procesador de pagos listo para producción. Los enlaces de cobro y QR comparten detalles, pero no envían ni confirman fondos. CI y tests automatizados no son una auditoría ni prueban transacciones por sí solos. La bóveda Soroban experimental queda fuera de esta demo. No afirmamos preparación para Mainnet ni garantías de seguridad.

## Repositorio y aplicación

- Código abierto: https://github.com/ACTECNICAL66/BalsePay-Protocol
- Aplicación: https://balsepay-protocol.vercel.app/
