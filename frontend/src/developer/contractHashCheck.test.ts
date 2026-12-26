import { describe, expect, it } from 'vitest';
import { compareWasmHashes, hashWasmFile } from './contractHashCheck';

const a = 'a'.repeat(64);

describe('comparación local de WASM', () => {
  it('normaliza y compara hashes idénticos', () => {
    expect(compareWasmHashes(a.toUpperCase(), a)).toMatchObject({ matches: true, normalizedLocal: a });
  });
  it('marca una diferencia sin inferir la seguridad del contrato', () => {
    expect(compareWasmHashes(a, 'b'.repeat(64)).matches).toBe(false);
  });
  it('rechaza hashes truncados o formatos inválidos', () => {
    expect(() => compareWasmHashes('abc', a)).toThrow(/SHA-256/);
  });
  it('rechaza archivos que no son WASM y archivos vacíos', async () => {
    await expect(hashWasmFile(new File(['x'], 'artifact.txt'))).rejects.toThrow(/\.wasm/);
    await expect(hashWasmFile(new File([], 'contract.wasm'))).rejects.toThrow(/\.wasm/);
  });
});
