# Escrow BalsePay — checklist Testnet

**Estado:** la interfaz y el cliente Soroban son experimentales. El Vault está desplegado en Stellar Testnet según el registro público; ese despliegue no demuestra una transacción funcional de escrow. El código no está auditado. No configurar Mainnet ni usar fondos reales.

## Diseño actual

- El comprador llama `create_escrow` y deposita un token SEP-41/Soroban en el contrato; la clave es `(buyer, id)`.
- El comprador autoriza `release_escrow` para transferir al vendedor.
- A partir de `deadline`, el comprador puede autorizar `refund_escrow` si el estado sigue `Pending`.
- Es un escrow sin árbitro: el vendedor no tiene garantía de cobro si el comprador no libera y el comprador debe iniciar el reembolso. No hay disputa, resolución parcial, cancelación ni admin/rescate.
- `contracts/vault` también conserva el timelock preexistente. Estos flujos son independientes y no deben mezclarse.
- Token solo vía la interfaz Soroban SEP-41; XLM nativo y el activo clásico USDC (issuer/trustline) no son el token de este escrow. No aceptar un Token ID de usuario sin verificarlo contra la configuración.

## Configuración del frontend

Copiar `frontend/.env.example` a `frontend/.env.local` y completar únicamente después de desplegar y verificar ambos contratos en Stellar Testnet:

```dotenv
VITE_BALSEPAY_VAULT_TESTNET_ID=C...
VITE_BALSEPAY_TESTNET_USDC_SAC_ID=C...
```

Vite expone variables `VITE_*` al navegador; estos IDs son públicos, **no son secretos**. Nunca poner una clave privada o seed en estas variables. Si los IDs están vacíos o no tienen formato Contract ID, el botón de checkout queda bloqueado. Confirmar que el token corresponde al USDC SAC previsto en Testnet; no asumir que un issuer de activo clásico es un Contract ID de SAC.

## Pruebas antes de activar

1. Con Rust 1.92.0, `wasm32v1-none`, Stellar CLI 30.0.1 y crates.io disponible:
   ```sh
   cd contracts/vault
   cargo test
   stellar contract build
   ```
2. Revisión del código por segunda persona: autorización buyer/token, errores de transfer, doble ejecución, expiración, TTL/restauración, tratamiento de IDs y controles para token/contrato.
3. Desplegar exclusivamente a Testnet en una cuenta efímera de pruebas. Verificar por RPC el WASM/ID, contrato y passphrase antes de configurar el frontend.
4. Preparar cuentas buyer/seller y token SAC Testnet de prueba. Probar cada rama en Testnet y verificar hash, status, ledger, evento y saldos con RPC/explorador. Registrar los hashes reales después de consultar la red.
5. Abrir el enlace público en una segunda sesión/navegador. Comprobar el monto, fecha límite, seller, token y contract ID en la URL y en Freighter; simular error RPC/tiempo agotado, restauración del estado, ID duplicado, reembolso prematuro y acciones repetidas.
6. Confirmar que no se comunica como «garantizado», «seguro», «Mainnet» o «pagado» mientras no haya pruebas independientes y una resolución de disputas adecuada.

No inventar Contract IDs o hashes. Si la CLI, build o resultado RPC no puede verificarse, dejar el flujo deshabilitado. El estado local/receipt de la pestaña es una ayuda de recuperación, no evidencia por sí solo.
