# BalsePay Protocol

**Pagá, dividí y cobrá en Stellar desde una interfaz web.** BalsePay es un proyecto en desarrollo para preparar pagos de XLM a una o varias cuentas, y compartir solicitudes de cobro mediante enlaces o códigos QR.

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
- **Interfaz accesible:** usar temas claro y oscuro, navegación móvil y subtítulos o transcripción de la demo.


---

Proyecto de Alejandro Cantón ([@ACTECNICAL66](https://github.com/ACTECNICAL66)) para *Ship It Argentina: Builder Challenge (BAF × Stellar)*.
