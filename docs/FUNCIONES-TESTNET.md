# Bóveda: preparar funciones para el desafío Testnet

**Estado:** hay pruebas unitarias y compilación WASM en CI, pero no tenemos una invocación real verificada en Testnet. Los comandos siguientes son una **receta propuesta, aún no ejecutada de extremo a extremo**. Requieren acceso a Testnet y Stellar CLI 30.0.1 o posterior. Si alguno falla, detenerse y revisar el error; no registrar ni presentar un hash como exitoso sin comprobarlo.

Según la consigna mostrada, cada función pública debe estar desplegada, usarse en Testnet, tener un test en el repositorio y contar con su **propia transacción**. Las funciones que solo leen o guardan un valor no cuentan. La aceptación y el puntaje los deciden los organizadores; no asumir que dos funciones del mismo contrato o funciones ya existentes serán aceptadas.

## Candidatas

| Función | Qué hace | Pruebas existentes |
| --- | --- | --- |
| `deposit_timelock` | Solicita autorización y transfiere tokens al contrato, con fecha de desbloqueo. | `deposit_moves_tokens_and_records_exact_fields`, validaciones y autorización. |
| `withdraw` | Solicita autorización del beneficiario y transfiere los tokens tras el desbloqueo. | `prevents_early_withdraw_and_allows_exact_unlock_boundary`, doble retiro y autorización. |

Las pruebas están en `contracts/vault/src/test.rs`; son unitarias y no prueban una red real. `get_vault` es solo lectura y no se propone para puntaje. `keep_alive` tampoco se propone sin confirmar si sus reglas de TTL satisfacen la consigna.

## 1. Preparación y despliegue

Seguí primero las secciones 1 y 2 de [TESTNET-GUIA.md](TESTNET-GUIA.md): generá una cuenta **solo Testnet**, fondeala, compilá y desplegá el contrato. Guardá la dirección pública y el ID del contrato desplegado. No confundas ese ID con el hash de la transacción ni compartas claves privadas, frases semilla ni XDR firmado.

En tu propia computadora, con Bash y desde el directorio `contracts/vault`, configurá la misma identidad utilizada en la guía. El identificador público del contrato debe copiarse desde el despliegue real, no inventarse:

```sh
read -r -p 'ID público del contrato desplegado (C...): ' VAULT
ACCOUNT=$(stellar --config-dir "$HOME/.config/balsepay-testnet" keys address balsepay-test)
TOKEN=$(stellar --config-dir "$HOME/.config/balsepay-testnet" contract id asset --network testnet --asset native)
printf 'Contrato: %s\nCuenta pública: %s\nContrato XLM Testnet: %s\n' "$VAULT" "$ACCOUNT" "$TOKEN"
```

`TOKEN` es el ID derivado del contrato de activo Stellar para XLM nativo **en Testnet**, no una transacción. Confirmá en Testnet que el contrato de activo exista; si no está disponible, investigá su estado antes de seguir. No uses este procedimiento con activos reales.

## 2. Depositar XLM de prueba

Este ejemplo usa la misma cuenta de prueba como depositante y beneficiaria para simplificar la firma. Usa nonce `1` **solo si aún no fue utilizado por esa cuenta en este contrato**. La cantidad `1000000` son 0,1 XLM en stroops; conservá fondos de prueba suficientes para reservas y comisiones. El reloj de la computadora debe estar sincronizado: la fecha debe ser futura respecto al timestamp del ledger, no solo al reloj local.

```sh
UNLOCK=$(($(date +%s) + 600))
printf 'Desbloqueo Unix: %s\n' "$UNLOCK"
stellar --config-dir "$HOME/.config/balsepay-testnet" contract invoke \
  --network testnet --source balsepay-test --id "$VAULT" --send yes -- \
  deposit_timelock --depositor "$ACCOUNT" --beneficiary "$ACCOUNT" \
  --token_address "$TOKEN" --nonce 1 --amount 1000000 --unlock_timestamp "$UNLOCK"
```

Confirmá que se haya enviado y que el resultado sea exitoso. Buscá el **hash de la invocación** en la salida o en el historial Testnet de la cuenta pública en Stellar Expert. Verificá que la transacción llame a `deposit_timelock` del contrato desplegado; el ID de contrato y el hash WASM no son hashes de transacción. Si el resultado es incierto, consultá el historial antes de reintentar: el nonce podría ya estar ocupado.

## 3. Consultar y retirar

La consulta de abajo es una simulación de solo lectura y **no sirve como transacción de función para reclamar puntos**:

```sh
stellar --config-dir "$HOME/.config/balsepay-testnet" contract invoke \
  --network testnet --source balsepay-test --id "$VAULT" --send no -- \
  get_vault --depositor "$ACCOUNT" --nonce 1
```

Esperá hasta que el timestamp de un ledger Testnet sea al menos `UNLOCK`. No uses solo el reloj local para dar por cumplido el desbloqueo. Luego, con la misma cuenta de prueba que figura como beneficiaria:

```sh
stellar --config-dir "$HOME/.config/balsepay-testnet" contract invoke \
  --network testnet --source balsepay-test --id "$VAULT" --send yes -- \
  withdraw --depositor "$ACCOUNT" --nonce 1
```

Si el retiro falla por estar bloqueado, esperá y comprobá el ledger antes de reintentar. Si el resultado es ambiguo, verificá el historial y el estado antes de volver a enviar. Verificá que la **segunda transacción**, distinta de la de depósito, invoque `withdraw` y haya tenido éxito. No intentes reutilizar el nonce ni retirar dos veces.

## 4. Evidencia para cada formulario

1. Copiá el hash público de cada invocación confirmada y abrilo en `https://stellar.expert/explorer/testnet/tx/HASH` (reemplazando `HASH` por el valor real).
2. Desde la raíz del repositorio, `node scripts/testnet/verify.mjs rpc HASH` verifica estado y ledger, pero **no** verifica la función invocada ni que pertenezca a BalsePay. El historial RPC es limitado; `NOT_FOUND` no demuestra fallo. Contrastá los detalles en el explorador.
3. Anotá fecha, contrato, función, ledger, hash y enlace en [DEPLOYMENT_TXS.md](DEPLOYMENT_TXS.md) solo tras verificarlos. Para reclamar, usá `deposit_timelock` y su transacción; para `withdraw`, su propia transacción. Respetá los límites y días que indique el formulario.

La bóveda sigue siendo experimental, sin auditoría y sin demostración de restauración de TTL. **No usar con fondos reales.**
