import { runTestnetDemo } from './testnet-demo.js';

if (process.argv.length !== 3 || process.argv[2] !== '--confirm-testnet') {
  console.error('Uso: npm run demo:testnet -- --confirm-testnet');
  console.error('Crea cuentas efímeras y envía un pago real de 1 XLM de prueba en Stellar Testnet.');
  process.exitCode = 2;
} else {
  try {
    await runTestnetDemo({ report: event => console.log(JSON.stringify(event)) });
  } catch (error) {
    // Never print a provider response, signed transaction, API key or secret.
    const safe = error instanceof Error && /^(Estado del envío desconocido|Respuesta de envío inesperada|El pago se envió|La respuesta de verificación es inválida|La red no es Stellar Testnet)/.test(error.message) ? error.message : 'La prueba no pudo completarse. Comprobá conectividad Testnet y volvé a consultar el hash si se informó antes del envío.';
    console.error(safe);
    process.exitCode = 1;
  }
}
