import { backupDatabase } from './backup.js';

const [source, destination, ...extra] = process.argv.slice(2);
if (!source || !destination || extra.length) {
  console.error('Uso: npm run backup -- RUTA_BASE RUTA_COPIA');
  process.exitCode = 2;
} else {
  try {
    const result = await backupDatabase(source, destination);
    console.log(`Copia SQLite creada y comprobada (${result.pages} páginas). Protegé el archivo y sus secretos asociados.`);
  } catch (error) {
    console.error(`No se pudo crear la copia: ${error instanceof Error ? error.message : 'error desconocido'}`);
    process.exitCode = 1;
  }
}
