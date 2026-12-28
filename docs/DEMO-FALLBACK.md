# Fallback de demo cuando Testnet/RPC está lento

Usa este recorrido si Friendbot, Horizon o Soroban RPC no responde durante una demo. No presentes datos históricos como si fueran una operación recién realizada.

1. Abre la app y muestra la preparación/revisión del lote con Testnet claramente visible. Si la wallet o el RPC falla, conserva el estado real en pantalla; no simules una firma ni afirmes confirmación.
2. Muestra las capturas del repositorio: [portada](capturas/portada.webp) y [panel sin wallet conectada](capturas/panel.webp). Ambas ilustran interfaz, no transacciones.
3. Para la evidencia histórica de lote, abre [Stellar Expert Testnet](https://stellar.expert/explorer/testnet/tx/b098e8bf7df43a146c5162af03aaea773996ebd9ad566c0dd4e4e16f794f93df). Identifica expresamente que fue un lote previo: Successful, ledger `6459921`, tres pagos XLM, dos destinos.
4. Para mostrar solo el despliegue del Vault, abre [el Contract ID](https://stellar.expert/explorer/testnet/contract/CBKZQRM6K6YTI5IURSWJNUWRPRYVOHNTMT5L5UATD4XNDESPCISAGT5F) y sus [transacciones](DEPLOYMENT_TXS.md). Aclara que no se ha demostrado una llamada funcional de timelock o escrow.
5. Si el estado queda pendiente, no reenvíes la operación sin consultar primero su hash. Termina describiendo el bloqueo con honestidad; el fallback no reemplaza una grabación continua nueva de wallet a explorador.

## Una grabación continua nueva

Para una demo que afirme un pago recién hecho, graba sin cortes el inicio, preparación, revisión, aprobación en Freighter, hash y explorador de esa misma transacción. Oculta secretos y datos privados sin cortar la transición que prueba continuidad. Usa solo Testnet. El operador debe publicar/revisar el video y completar cualquier URL externa; no se genera una transacción ni se publica un video automáticamente desde este documento.
