const SHA256 = /^[a-f0-9]{64}$/i;

export function compareWasmHashes(localSha256: string, deployedSha256: string): { matches: boolean; normalizedLocal: string; normalizedDeployed: string } {
  const local = localSha256.trim().toLowerCase();
  const deployed = deployedSha256.trim().toLowerCase();
  if (!SHA256.test(local) || !SHA256.test(deployed)) throw new Error('Ingresá dos hashes SHA-256 completos de 64 caracteres hexadecimales.');
  return { matches: local === deployed, normalizedLocal: local, normalizedDeployed: deployed };
}

export async function hashWasmFile(file: File): Promise<string> {
  const MAX_BYTES = 10 * 1024 * 1024;
  if (!file.name.toLowerCase().endsWith('.wasm') || file.size <= 0 || file.size > MAX_BYTES) {
    throw new Error('Seleccioná un archivo .wasm no vacío de hasta 10 MB.');
  }
  if (!globalThis.crypto?.subtle) throw new Error('Este navegador no ofrece Web Crypto en un contexto seguro.');
  const bytes = await file.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
}
