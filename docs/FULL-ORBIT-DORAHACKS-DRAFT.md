# DoraHacks BUIDL — Stellar Hacks: Full Orbit

**Estado: borrador listo para revisión del participante; no enviado.** Antes de publicar, verifica las reglas, la ventana de trabajo elegible, el enlace de demo y que el repositorio público esté actualizado. No presentes la bóveda como desplegada ni la app como lista para Mainnet.

## Nombre

BalsePay Protocol

## Resumen corto

BalsePay ayuda a equipos y comunidades a preparar y revisar varios pagos Stellar en un mismo lote, aprobarlos explícitamente en Freighter y comprobar después las operaciones públicas por hash. El prototipo prioriza Testnet y deja la firma bajo control de la wallet del usuario.

## Problema

Organizadores, equipos pequeños y comunidades suelen repartir fondos entre varias personas. Preparar cada transferencia por separado multiplica los pasos de revisión y aumenta la posibilidad de equivocarse al copiar direcciones o importes.

## Qué construimos

BalsePay es una interfaz web de código abierto para pagos en Stellar. Permite cargar varios destinatarios manualmente, pegar una lista o importar CSV/TSV; revisar destino, importe, activo, red y comisión estimada; y solicitar la firma de una transacción con varias operaciones de pago desde Freighter. Después, el usuario puede consultar los datos públicos de la transacción y sus operaciones usando el hash.

Las solicitudes y los QR comparten detalles para que otra persona revise un pago; **no envían ni confirman fondos por sí mismos**. BalsePay no pide ni almacena frases semilla o claves privadas y no firma ni mueve fondos sin aprobación explícita en la wallet.

## Qué lo distingue

El foco es hacer comprensible el recorrido completo —preparar, revisar, aprobar en la wallet y verificar en la red— para equipos pequeños y comunidades, incluyendo usuarios hispanohablantes. No afirmamos que los pagos múltiples sean una invención nueva ni que exista validación de mercado concluida.

## Usuarios objetivo

Organizadores de comunidades, equipos pequeños y desarrolladores del ecosistema Stellar que coordinan pagos a varios destinatarios.

## Evidencia en Stellar Testnet

El explorador público informa el siguiente resultado:

- Red: Stellar Testnet
- Hash: `b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df`
- [Abrir transacción en Stellar Expert Testnet](https://stellar.expert/explorer/testnet/tx/b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df)
- Estado informado: Successful · Ledger `6459921`
- Operaciones: 3 pagos XLM; `10 XLM` y `2 XLM` a `GAVA…XDUK`, y `5 XLM` a `GBUG…XWHR` (dos destinos distintos)
- Fecha que muestra el explorador: `2026-12-26 22:14:25 UTC`
- Procedencia: transacción proporcionada por el operador y consultada en el explorador público. Esta evidencia demuestra esta ejecución en Testnet; no es una auditoría, no demuestra comportamiento de Soroban Vault ni preparación para Mainnet.

## Demo

App en vivo: https://balsepay-protocol.vercel.app/

**Video:** hay un borrador MP4 subtitulado de 25 segundos en [`docs/media/balsepay-full-orbit-demo.mp4`](media/balsepay-full-orbit-demo.mp4). Es una pieza visual silenciosa con placas, captura del historial local aportada por el operador y el hash Testnet; no es una grabación continua de pantalla ni incluye narración. Puede adjuntarse si la plataforma acepta el archivo, pero una captura real del flujo resulta más fuerte. No hay todavía URL pública de video; agregarla al BUIDL solo después de subir y revisar el archivo. Ver guion y límites en [`FULL-ORBIT-DEMO-SCRIPT.md`](FULL-ORBIT-DEMO-SCRIPT.md).

## Cómo ejecutar localmente

Requisitos: Git, Node.js 22.22.3 (o Node 22.13+) y npm. Freighter se necesita para aprobar una transacción Testnet, no para explorar la interfaz.

```bash
git clone https://github.com/ACTECNICAL66/BalsePay-Protocol.git
cd BalsePay-Protocol/frontend
npm ci
npm run dev
```

Abre la URL local que muestra Vite. Para una demostración on-chain, configura Stellar Testnet tanto en BalsePay como en Freighter, usa cuentas y activos de prueba, comprueba cada destino e importe y aprueba únicamente la transacción que Freighter muestra. Nunca introduzcas una frase semilla o clave privada en BalsePay.

## Alcance y seguridad

BalsePay es un prototipo web; no es un procesador de pagos de producción. La bóveda Soroban es experimental, no auditada, no está desplegada de forma verificable en este entorno y no forma parte de la demo de pagos múltiples. No afirmamos preparación para Mainnet. CI y tests automáticos no envían transacciones ni constituyen una auditoría independiente.

## Repositorio

https://github.com/ACTECNICAL66/BalsePay-Protocol

## Checklist antes de enviar

- [ ] Revisar el repositorio público, README y pasos desde un clon limpio.
- [ ] Abrir la app en un navegador limpio y confirmar que la URL pública funciona.
- [ ] Confirmar la transacción y cada operación directamente en Stellar Expert Testnet.
- [ ] Grabar el video real y agregar su enlace si se decide incluirlo; si no, omitir el campo.
- [ ] Revisar que las afirmaciones sobre features implementadas, Testnet y Soroban coincidan con el repositorio.
- [ ] Confirmar las reglas oficiales, elegibilidad personal y ventana de trabajo que puntúa; no atribuir al hackatón funcionalidades anteriores al evento.
- [ ] Revisar la página BUIDL final y enviarla desde la cuenta DoraHacks del participante. Esta edición no realiza el envío.
