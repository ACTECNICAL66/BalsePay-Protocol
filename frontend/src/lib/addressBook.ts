import type { AddressBookEntry } from '../types/developer';
import { validateDestination } from './paymentIntent';

export const ADDRESS_BOOK_KEY = 'balsepay.developer.addressbook.v1';
export function validateEntry(entry: AddressBookEntry): AddressBookEntry {
  const alias = entry.alias.trim(); const address = entry.address.trim();
  if (!alias || alias.length > 40 || /[\u0000-\u001f\u007f]/.test(alias)) throw new Error('El alias debe tener entre 1 y 40 caracteres.');
  validateDestination(address);
  return { alias, address };
}
export function addAddress(entries: AddressBookEntry[], entry: AddressBookEntry): AddressBookEntry[] {
  const next = validateEntry(entry);
  if (entries.length >= 100) throw new Error('La agenda admite hasta 100 contactos.');
  if (entries.some(e => e.alias.toLocaleLowerCase() === next.alias.toLocaleLowerCase())) throw new Error('Ese alias ya existe.');
  return [...entries, next];
}
export function loadAddressBook(storage: Storage): AddressBookEntry[] {
  const raw = storage.getItem(ADDRESS_BOOK_KEY);
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.length > 100) throw new Error('Agenda local inválida.');
  return parsed.reduce<AddressBookEntry[]>((acc, item: unknown) => {
    if (!item || typeof item !== 'object' || !('alias' in item) || !('address' in item) || typeof item.alias !== 'string' || typeof item.address !== 'string') throw new Error('Agenda local inválida.');
    return addAddress(acc, { alias: item.alias, address: item.address });
  }, []);
}
export function saveAddressBook(storage: Storage, entries: AddressBookEntry[]): void {
  const valid = entries.reduce<AddressBookEntry[]>((acc, entry) => addAddress(acc, entry), []);
  storage.setItem(ADDRESS_BOOK_KEY, JSON.stringify(valid));
}
