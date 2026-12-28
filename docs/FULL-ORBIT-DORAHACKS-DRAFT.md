# DoraHacks BUIDL — Stellar Hacks: Full Orbit

**Estado: borrador local, no enviado.** Antes de publicar, confirma reglas/eligibilidad, que la ficha apunte al commit final y que el video sea el correcto. La app y el contrato son de Testnet; no afirmamos preparación para Mainnet.

## Ficha rápida para jueces

**Demo/app:** [Abrir BalsePay](https://balsepay-protocol.vercel.app/) · [Sección demo](https://balsepay-protocol.vercel.app/#demo). Verificá en Vercel que el commit publicado corresponda a la entrega antes de compartir.

**Verificación de 1 comando (solo lectura):** desde la raíz de un clon limpio con Node.js 22 y acceso a Horizon Testnet:

```sh
node scripts/testnet/verify.mjs horizon b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df
```

El verificador informa red, estado y ledger para el hash histórico; no demuestra que la operación se haya hecho durante una nueva demo ni valida por sí solo el tipo/propósito de cada pago. Abrí el enlace Stellar Expert debajo para revisar las operaciones. No firma ni envía transacciones.

- **Proyecto:** BalsePay Protocol — interfaz open source para preparar y revisar pagos Stellar a varios destinatarios, aprobarlos en Freighter y verificar operaciones públicas por hash.
- **App:** https://balsepay-protocol.vercel.app/
- **Vault Soroban Testnet:** [`CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F`](https://stellar.expert/explorer/testnet/contract/CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F)
- **Verificación rápida — pago múltiple:** [TX exitosa, ledger 6459921](https://stellar.expert/explorer/testnet/tx/b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df); 3 operaciones XLM (10 + 2 XLM a una cuenta y 5 XLM a otra). Hash histórico aportado por el operador, no parte de una grabación nueva.
- **Verificación del despliegue:** [crear contrato](https://stellar.expert/explorer/testnet/tx/597374048354d58374761a42268f07080e297e9bbd2e03648ce0ef2ef2321758) · [subir WASM](https://stellar.expert/explorer/testnet/tx/0670b016be5d4c3d2189b3912169b63d2f7aa96adc1b51a5e7cc7a4967212c34) · WASM SHA-256 `6758620b27da60803b64bad50b97fcd6c0e1131e5753c290ffa152555063ca56`.
- **Video disponible:** [recorrido ilustrado de la interfaz](../frontend/public/media/balsepay-demo.mp4). No es una captura continua de Freighter ni evidencia de una transferencia. No hay URL pública de YouTube/Loom; no describirlo como demo on-chain.

Los datos y límites de evidencia están centralizados en [`DEPLOYMENT_TXS.md`](DEPLOYMENT_TXS.md). Stellar Expert muestra fecha 27 dic 2026 para las transacciones de despliegue y 26 dic 2026 para el lote; el operador confirma que esas fechas corresponden a las ejecuciones.

## Problema y solución

Organizadores, equipos y comunidades distribuyen fondos entre varias personas. Preparar cada transferencia por separado multiplica revisiones y errores al copiar direcciones e importes. BalsePay permite preparar una lista, revisarla y firmar un lote desde Freighter; cada operación es inspeccionable por su hash público.

Las solicitudes y códigos QR comparten detalles para revisión; no envían fondos. BalsePay no pide ni almacena frases semilla o claves privadas. Quick-Fill convierte texto localmente en filas editables, sin asignar identidades ni firmar. La API de agentes puede preparar XDR sin firmar y verificar un hash, pero no paga autónomamente ni implementa un facilitador x402 completo.

### Ejemplo de uso regional (ilustrativo, no validación de mercado)

**Job-to-be-done hipotético:** cuando una cooperativa o pequeño comercio de Córdoba debe devolver gastos o pagar a varias personas, quiere preparar y revisar cada destinatario/importe, autorizar un lote desde su wallet y usar el hash público para una conciliación sencilla después. Es un caso ilustrativo, no un cliente activo ni una necesidad validada con entrevistas; no afirmamos ahorros medidos. El escrow Soroban es experimental y no forma parte de este flujo demostrado.

## Por qué Stellar / Soroban

- Stellar ofrece liquidación pública y pagos atómicos de varias operaciones, de modo que el juez puede inspeccionar el resultado en un explorador.
- Freighter mantiene la firma bajo control del usuario; Soroban permite expresar reglas programables de autorización y tiempo para experimentos de timelock/escrow.
- Un backend tradicional puede guardar propuestas, pero no ofrece por sí solo liquidación Stellar pública e inspeccionable; los contratos requieren igualmente pruebas, revisión y operación responsable.

### Encaje con Mixtape 2026

BalsePay encaja como capa de integración wallet-to-settlement del ecosistema Stellar: usa preparación multi-operación de Stellar, aprobación explícita en Freighter y consulta pública por hash; además interpreta URI SEP-7 y verifica propuestas firmadas SEP-53. Soroban aporta el espacio programable para el Vault, pero su timelock/escrow sigue en roadmap de validación. No afirmamos una integración formal con un servicio específico de Mixtape ni un ciclo funcional end-to-end del Vault.

### Diferencial comprobable vs. roadmap

- **En código hoy:** preparación/revisión de pagos multi-destinatario y aprobación en Freighter, lookup público de recibos/operaciones por hash, interpretación de URI SEP-7, propuestas SEP-53 y cliente Vault experimental. **Evidencia separada:** existe un despliegue Testnet del Vault y un hash histórico multi-pago aportado por el operador; el hash no se atribuye a una grabación ni a un recorrido web reproducido ahora.
- **Roadmap, no entregado como funcional:** ciclo completo de timelock/escrow, auditoría externa, operación Mainnet, monitoreo y controles de producción. El Contract ID prueba despliegue del Vault, no estas funciones.

## Adopción: probar ahora y habilitar piloto

1. **Comercio/cooperativa:** clonar el repo, usar Testnet y un grupo de cuentas de prueba; preparar una lista de reembolsos, revisar cada fila y autorizar en Freighter. El caso de Córdoba es hipótesis de uso, no cliente activo.
2. **Desarrollador:** ejecutar el verificador de solo lectura para el hash público y revisar las operaciones; probar SEP-7/SEP-53 y el checkout API únicamente con fixtures/datos Testnet. No tratar unit tests como evidencia de pago.
3. **Piloto real:** solo considerar tras auditoría independiente del commit exacto, ciclo integral aprobado en Testnet, límites/controles operativos verificables, monitoreo/alertas, contingencia ensayada y aprobación explícita. Hasta entonces no Mainnet ni fondos reales.

## Demo y fallback

La demostración principal recomendada es la ruta de pago múltiple con Testnet y Freighter, no una promesa de uso del Vault. Para grabar una ejecución nueva y continua, seguir [`FULL-ORBIT-DEMO-SCRIPT.md`](FULL-ORBIT-DEMO-SCRIPT.md): inicio, preparación, revisión, firma explícita, hash y página pública del explorador. Usar una cuenta de prueba; narrar cualquier estado pendiente o error, no repetir el envío a ciegas.

Si Testnet/RPC está lento, usar el fallback estático: enseñar las capturas de interfaz (`docs/capturas/`) y abrir el hash histórico de la ficha rápida en Stellar Expert, identificándolo en pantalla como evidencia histórica independiente de la sesión. La grabación continua solicitada aún debe realizarse y revisarse por el operador antes de publicar; no se simula ni se presenta el MP4 ilustrado como reemplazo.

Para respuestas cortas sobre RPC/webhooks, idempotencia y los bloqueos de Mainnet, ver el [brief de defensa del jurado](FULL-ORBIT-DEFENSE.md).

## Ejecución reproducible

Requisitos: Node.js `22.22.3` (versión de `.nvmrc`) y npm. No hacen falta secretos para el build ni las pruebas unitarias. Freighter y XLM de prueba solo se requieren para una transacción Testnet real.

```bash
git clone https://github.com/ACTECNICAL66/BalsePay-Protocol.git
cd BalsePay-Protocol/frontend
npm ci
npm test
npm run build
```

Para el backend: `cd ../backend && npm ci && npm test`. Para pruebas del verificador Testnet, desde la raíz: `node --test scripts/testnet/*.test.mjs`. El frontend se puede explorar con `npm run dev`; la API desplegada/configurada no se inicia con Vite. Las variables están documentadas en `frontend/.env.example` y `backend/.env.example`; no uses ni publiques secretos.

## Declaración de estado para la ficha

**Prototipo de Testnet con pruebas automatizadas aprobadas y evidencia on-chain histórica documentada; Mainnet queda bloqueada hasta completar auditoría independiente, controles operativos y validación integral.** Las pruebas automatizadas no demuestran un flujo on-chain funcional de timelock/escrow ni una ejecución real nueva de punta a punta.

## Alcance y seguridad

El Vault está desplegado en Testnet; el despliegue no prueba llamadas funcionales de depósito/retiro timelock ni la liberación/reembolso de escrow. El código es experimental y no auditado. La app no es procesador comercial, la API de agentes no es autónoma, los límites del navegador no son controles on-chain, y CI no sustituye auditoría ni evidencia de usuario real.

## Checklist antes de enviar

- [ ] Reconfirmar URL de producción y el commit exacto en Vercel.
- [ ] Ejecutar tests/build desde un clon limpio y revisar el CI del mismo commit que se envía.
- [ ] Hacer y grabar una transacción Testnet nueva si la demo promete recorrido continuo; no reutilizar el hash histórico como si fuese nuevo.
- [ ] Publicar un único video revisado; mientras no haya URL externa verificada, no inventarla.
- [ ] Revisar reglas, fechas y elegibilidad de DoraHacks; enviar la ficha desde la cuenta del participante.
