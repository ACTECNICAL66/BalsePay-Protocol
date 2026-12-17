import { describe, expect, it, vi } from 'vitest';
import { copyText } from './clipboard';

describe('copiar texto', () => {
  it('copia el texto exacto cuando el navegador lo permite', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    await copyText('web+stellar:pay?destination=G&amount=1', { writeText });
    expect(writeText).toHaveBeenCalledWith('web+stellar:pay?destination=G&amount=1');
  });
  it('informa un método manual si no está disponible o se deniega el permiso', async () => {
    await expect(copyText('x', undefined)).rejects.toThrow('manualmente');
    await expect(copyText('x', { writeText: vi.fn().mockRejectedValue(new Error('denegado')) })).rejects.toThrow('manualmente');
  });
});
