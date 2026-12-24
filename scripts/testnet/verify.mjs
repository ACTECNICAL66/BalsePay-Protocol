#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  formatBatchEvidence, formatEvidence, verifyHorizonPaymentBatch,
  verifyHorizonTransaction, verifyRpcTransaction,
} from './evidence.mjs';

const usage = [
  'Uso:',
  '  node scripts/testnet/verify.mjs <horizon|rpc> <hash-de-transacción>',
  '  node scripts/testnet/verify.mjs batch <hash-de-transacción> <plan-local.json>',
].join('\n');
const [mode, hash, ...extra] = process.argv.slice(2);
if (mode === '--help' && !hash && !extra.length) {
  console.log(usage);
  console.log('Modo solo lectura: no firma ni envía transacciones. Verifica la red y el éxito; en modo batch compara source, activo y todas las operaciones de pago con el plan local. No valida el tipo de operación ni su relación con BalsePay.');
} else if (mode === 'batch' && hash && extra.length === 1) {
  try {
    const content = await readFile(resolve(extra[0]), 'utf8');
    if (Buffer.byteLength(content, 'utf8') > 32_768) throw new Error('El plan local supera el tamaño máximo de 32 KiB.');
    let plan;
    try { plan = JSON.parse(content); } catch { throw new Error('El plan local no contiene JSON válido.'); }
    console.log(formatBatchEvidence(await verifyHorizonPaymentBatch(hash, plan)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'No se pudo verificar el lote.');
    process.exitCode = 1;
  }
} else if (['horizon', 'rpc'].includes(mode) && hash && !extra.length) {
  try {
    const verify = mode === 'horizon' ? verifyHorizonTransaction : verifyRpcTransaction;
    console.log(formatEvidence(await verify(hash)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'No se pudo verificar la transacción.');
    process.exitCode = 1;
  }
} else {
  console.error(usage);
  process.exitCode = 2;
}
