export type Merchant = { id: string; name: string; createdAt: string };
export type MerchantKey = { id: string; createdAt: string; revokedAt: string | null };
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
function idPath(id: string): string { if (!uuid(id)) throw new Error('Identificador inválido.'); return id; }
async function request(path: string, credential: string, method = 'GET', body?: object): Promise<unknown> {
  const response = await fetch(path, { method, headers: { Authorization: `Bearer ${credential}`, ...(body ? {'Content-Type':'application/json'} : {}) }, ...(body ? {body:JSON.stringify(body)} : {}), cache:'no-store', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(10000) });
  if (response.status === 401) throw new Error('Clave incorrecta o revocada.');
  if (response.status === 403) throw new Error('Esta función requiere la clave administradora.');
  if (!response.ok) throw new Error(`La operación no se completó (HTTP ${response.status}).`);
  return response.json();
}
function isMerchant(v: unknown): v is Merchant { return isObject(v) && uuid(v.id) && typeof v.name === 'string' && typeof v.createdAt === 'string'; }
function isKey(v: unknown): v is MerchantKey { return isObject(v) && uuid(v.id) && typeof v.createdAt === 'string' && (v.revokedAt === null || typeof v.revokedAt === 'string'); }
export async function listMerchants(key: string): Promise<Merchant[]> {
  const body=await request('/api/v1/merchants',key);
  if (!isObject(body) || !Array.isArray(body.merchants) || !body.merchants.every(isMerchant)) throw new Error('Respuesta de comercios inválida.');
  return body.merchants;
}
export async function createMerchant(key: string, name: string): Promise<Merchant> {
  const body=await request('/api/v1/merchants',key,'POST',{name});
  if (!isMerchant(body)) throw new Error('Respuesta de comercio inválida.'); return body;
}
export async function listMerchantKeys(key: string, id: string): Promise<MerchantKey[]> {
  const body=await request(`/api/v1/merchants/${idPath(id)}/keys`,key);
  if (!isObject(body) || !Array.isArray(body.keys) || !body.keys.every(isKey)) throw new Error('Respuesta de claves inválida.'); return body.keys;
}
export async function issueMerchantKey(key: string, id: string): Promise<string> {
  const body=await request(`/api/v1/merchants/${idPath(id)}/keys`,key,'POST');
  if (!isObject(body) || !uuid(body.id) || typeof body.key !== 'string' || !/^bpt_[A-Za-z0-9_-]{43}$/.test(body.key)) throw new Error('Respuesta de clave inválida.'); return body.key;
}
export async function revokeMerchantKey(key: string, id: string, keyId: string): Promise<void> {
  const body=await request(`/api/v1/merchants/${idPath(id)}/keys/${idPath(keyId)}`,key,'DELETE');
  if (!isObject(body) || body.status !== 'revoked') throw new Error('La API no confirmó la revocación.');
}
