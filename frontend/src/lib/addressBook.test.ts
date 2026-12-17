import { describe, expect, it, vi } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { addAddress, loadAddressBook, saveAddressBook, ADDRESS_BOOK_KEY } from './addressBook';
const address = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(9)).publicKey();
describe('agenda local', () => {
  it('valida dirección y evita alias duplicados', () => {
    const list = addAddress([], { alias:'  Ana ', address });
    expect(list).toEqual([{ alias:'Ana', address }]);
    expect(() => addAddress(list, {alias:'ana',address})).toThrow();
    expect(() => addAddress([], {alias:'Ana',address:'GNO'})).toThrow();
  });
  it('valida datos guardados antes de cargarlos', () => {
    const storage = { getItem: vi.fn(() => JSON.stringify([{alias:'A', address}])), setItem:vi.fn() } as unknown as Storage;
    expect(loadAddressBook(storage)).toEqual([{alias:'A',address}]);
    saveAddressBook(storage, [{alias:'A',address}]);
    expect(storage.setItem).toHaveBeenCalledWith(ADDRESS_BOOK_KEY, JSON.stringify([{alias:'A',address}]));
    vi.mocked(storage.getItem).mockReturnValue('[{"alias":"A","address":"INVALID"}]');
    expect(() => loadAddressBook(storage)).toThrow();
  });
});
