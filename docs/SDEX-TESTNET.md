# Terminal SDEX de BalsePay — alcance y seguridad

## Qué hay en esta iteración

- `frontend/src/lib/sdex.ts` usa Stellar SDK + Horizon para leer el libro SDEX, ofertas de la cuenta e historial, y prepara transacciones nativas.
- Market usa `pathPaymentStrictSend` con ruta solicitada a Horizon, cantidad de entrada y mínimo de salida elegidos por el usuario.
- Limit usa `manageSellOffer` para vender XLM y `manageBuyOffer` para comprar una cantidad de XLM con USDC a precio límite.
- Cancelación vuelve a firmar una operación de oferta con importe cero y el ID de oferta.
- Trustline USDC clásico se detecta en Horizon y puede habilitarse con `changeTrust` tras confirmación. La reserva mínima Stellar puede subir.
- El panel muestra libro, ofertas abiertas, trades del usuario y enlace al Vault separado.
- `payWithAutoConvert` prepara pagos de importe exacto con `pathPaymentStrictReceive` y un máximo de origen. No está conectado aún al checkout de comercios.

## Guardas deliberadas

- La interfaz Spot de esta etapa está restringida a Testnet y al par XLM/USDC clásico Testnet. No se habilita USDC Mainnet hasta verificar issuer, integración, pruebas y controles del producto.
- Toda operación financiera construida requiere firma explícita de Freighter; se comprueba cuenta y passphrase de red. La app no guarda claves privadas.
- El swap Market no garantiza precio: el usuario debe fijar mínimo de salida y revisar los datos que muestra Freighter.
- Las órdenes Limit son públicas y pueden ejecutarse parcialmente, permanecer abiertas o bloquear balance/reserva. Revisar la pestaña de órdenes y cancelar si corresponde.
- SDEX clásico no es el mismo activo/protocolo que el token USDC SAC usado por el escrow Soroban.
- Los datos del libro e historial proceden de Horizon; caídas, retraso, límites de API o falta de liquidez pueden impedir operar.

## No incluido / pendiente

- No hay DCA/bot ni keeper: ejecutar compras automáticas requiere contrato Soroban, permisos, política de fondos, keeper fiable, pruebas y revisión de seguridad. No depositar activos en una programación todavía inexistente.
- La conversión dentro del pago del checkout (`payWithAutoConvert`) está implementada como helper, pero falta integrarla en el flujo de cobro y probar casos de trustline, slippage y cuenta destino.
- No hay valoración completa USD de cartera con pasivos de ofertas; el dashboard actual no debe describirse como una cartera de exchange completa.
- Las operaciones no se han ejecutado en Testnet desde este entorno. Build/tests frontend no prueban el comportamiento on-chain ni certifican liquidez del par.
- Compilación y pruebas Rust del Vault siguen pendientes por falta de `cargo`/CLI Stellar en el entorno. No desplegar ni usar con fondos reales.

## Verificación local

Desde `frontend/`: `npm run build` y `npm test`. Para la prueba manual Testnet, usar una wallet de prueba, revisar issuer y red en Freighter, empezar con cantidades mínimas de faucet y confirmar cada hash en Horizon antes de reintentar.
