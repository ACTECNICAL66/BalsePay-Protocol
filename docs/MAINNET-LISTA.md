# Mainnet: preparación y condiciones de lanzamiento

**Estado: no lanzado ni verificado.** Este documento no autoriza ni ejecuta una operación en Mainnet. La consigna pide una app o contrato en Mainnet y una transacción real hecha desde el producto; usar Testnet, mostrar mocks o simplemente desplegar sin una transacción real no cumple esa condición.

## Separación de estado por red

### Verificado en Testnet

- El despliegue del Vault (Contract ID, upload del WASM y creación) está registrado con enlaces públicos en [`DEPLOYMENT_TXS.md`](DEPLOYMENT_TXS.md).
- La suite local de frontend, backend y verificador Testnet pasó en la ejecución registrada en [`TESTNET-VERIFICATION-LOG.md`](TESTNET-VERIFICATION-LOG.md).
- Esto no prueba un ciclo funcional de timelock/escrow ni habilita fondos reales.

### Pendiente para Mainnet

- Auditoría/revisión externa del contrato y de la app que se vaya a lanzar.
- Límites operativos y controles de abuso apropiados para producción.
- Monitoreo, alertas, respuesta a incidentes y contingencia/recuperación ensayada.
- Validación de configuración publicada y aprobación explícita de lanzamiento.

Ninguno de estos pendientes se considera completado por el despliegue Testnet, el CI o las pruebas locales.

## Alcance posible

El frontend tiene un selector Mainnet, pero eso **no demuestra** que esté listo para producción. Podría evaluarse un lanzamiento del producto de pagos sin incluir la bóveda: no es necesario poner el contrato de custodia experimental en Mainnet para probar el frontend. Validar con los organizadores qué consideran lanzamiento y transacción desde el producto.

La bóveda **no debe desplegarse ni recibir fondos reales** sin auditoría y pruebas adicionales. Un CI verde no sustituye una revisión de custodia, autorización, reentradas, TTL/restauración y tokens maliciosos.

## Antes de solicitar una operación real

- [ ] Completar las pruebas de extremo a extremo en Testnet: conexión de billetera, red equivocada, rechazo de firma, envío, confirmación, fallo y resultado ambiguo. Registrar evidencia real y revisar que los montos y destinatarios coincidan.
- [ ] Revisar seguridad independiente del código que se vaya a lanzar, dependencias, configuración de red, errores de Horizon/RPC, prevención de transacciones duplicadas y manejo de estados pendientes. Corregir hallazgos críticos.
- [ ] Preparar un despliegue de producción verificable: URL, versión/commit, HTTPS, configuración Mainnet y mecanismo de reversión. Verificar el entorno publicado; la mera existencia del selector no constituye un lanzamiento.
- [ ] Si se incluye la bóveda, además auditar el contrato y sus dependencias, probar el ciclo completo y restauración de TTL en Testnet, definir monitoreo, costos y recuperación. Mantenerla fuera de Mainnet hasta cerrar esas condiciones.
- [ ] Revisar con el equipo las obligaciones legales, fiscales y de privacidad aplicables, los mensajes de riesgo y el soporte a usuarios.
- [ ] Obtener aprobación expresa para una transacción Mainnet concreta. El titular revisa red, destinatario, monto y comisiones y firma en su propia billetera. Nunca pedir ni compartir claves, semillas o XDR firmado por chat.

## Evidencia cuando corresponda

Tras una transacción **real y confirmada desde el producto en Mainnet**, verificar en Stellar Expert la red pública, hash, ledger, estado, operación y versión desplegada. Registrar únicamente información pública y el enlace real en `DEPLOYMENT_TXS.md`; no confundir simulación, hash WASM o ID de contrato con hash de transacción. No declarar completado el apartado antes de esa verificación.
