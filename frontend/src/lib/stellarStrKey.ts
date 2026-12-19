const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const ACCOUNT_VERSION = 6 << 3;

/** Validate Stellar's base32 StrKey account encoding and CRC16-XModem checksum. */
export function isValidStellarPublicKey(value: string): boolean {
  if (typeof value !== 'string' || value.length !== 56) return false;
  const bytes: number[] = [];
  let accumulator = 0;
  let bitCount = 0;
  for (const char of value) {
    const digit = ALPHABET.indexOf(char);
    if (digit < 0) return false;
    accumulator = (accumulator << 5) | digit;
    bitCount += 5;
    if (bitCount >= 8) {
      bitCount -= 8;
      bytes.push((accumulator >>> bitCount) & 0xff);
    }
  }
  if (bytes.length !== 35 || bitCount !== 0 || bytes[0] !== ACCOUNT_VERSION) return false;
  let crc = 0;
  for (let index = 0; index < 33; index++) {
    crc ^= bytes[index] << 8;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return bytes[33] === (crc & 0xff) && bytes[34] === (crc >>> 8);
}
