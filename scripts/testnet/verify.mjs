#!/usr/bin/env node
import { formatEvidence, verifyHorizonTransaction, verifyRpcTransaction } from './evidence.mjs';

const usage = 'Uso: node scripts/testnet/verify.mjs <horizon|rpc> <hash-de-transacción>';
const [mode, hash, ...extra] = process.argv.slice(2);
if (mode === '--help' && !hash && !extra.length) {
  console.log(usage);
  console.log('Consulta solo lectura: no firma ni envía. No valida el tipo de operación.');
} else if (!['horizon', 'rpc'].includes(mode) || !hash || extra.length) {
  console.error(usage);
  process.exitCode = 2;
} else {
  try {
    const verify = mode === 'horizon' ? verifyHorizonTransaction : verifyRpcTransaction;
    console.log(formatEvidence(await verify(hash)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'No se pudo verificar la transacción.');
    process.exitCode = 1;
  }
}
