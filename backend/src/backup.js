import { closeSync, lstatSync, openSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync, backup } from 'node:sqlite';

/** Make a consistent SQLite snapshot without overwriting an existing destination. */
export async function backupDatabase(sourcePath, destinationPath) {
  if (typeof sourcePath !== 'string' || !sourcePath.trim() || typeof destinationPath !== 'string' || !destinationPath.trim()) {
    throw new Error('Indicá las rutas de origen y destino.');
  }
  const source = resolve(sourcePath);
  const destination = resolve(destinationPath);
  if (source === destination) throw new Error('El destino debe ser distinto de la base original.');
  // Refuse missing sources and symlinks instead of creating or following one accidentally.
  let info;
  try { info = lstatSync(source); } catch { throw new Error('La base de origen no existe o no se puede leer.'); }
  if (!info.isFile()) throw new Error('La base de origen debe ser un archivo regular.');

  // Reserve the path first; do not replace existing files, symlinks or backups.
  const fd = openSync(destination, 'wx', 0o600);
  closeSync(fd);
  let db;
  let completed = false;
  try {
    db = new DatabaseSync(source, { readOnly: true });
    const pages = await backup(db, destination);
    const copy = new DatabaseSync(destination, { readOnly: true });
    try {
      const result = copy.prepare('PRAGMA quick_check').all();
      if (result.length !== 1 || result[0].quick_check !== 'ok') throw new Error('La comprobación de integridad de la copia falló.');
    } finally { copy.close(); }
    completed = true;
    return { pages };
  } finally {
    try { db?.close(); } finally { if (!completed) rmSync(destination, { force: true }); }
  }
}
