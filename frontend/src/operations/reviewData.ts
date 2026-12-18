export type ReviewPayment = { memo:string; destination:string; amount:string; createdAt:string; expiresAt:string; transactionHash:string; operationId:string; ledger:number; verifiedAt:string };
export type ReviewPage = { payments:ReviewPayment[]; nextCursor:string | null };
const object = (value:unknown): value is Record<string,unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export async function fetchReviewRequired(key:string, before?:string):Promise<ReviewPage> {
  if (before !== undefined && (!/^[1-9][0-9]{0,15}$/.test(before) || !Number.isSafeInteger(Number(before)))) throw new Error('Cursor inválido.');
  const res = await fetch(`/api/v1/review-required${before ? `?before=${before}` : ''}`, {headers:{Authorization:`Bearer ${key}`},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000)});
  if (!res.ok) throw new Error('No se pudieron consultar pagos para revisión.');
  const body:unknown=await res.json();
  if (!object(body) || !Array.isArray(body.payments) || body.payments.length > 25 || !(body.nextCursor === null || (typeof body.nextCursor === 'string' && /^[1-9][0-9]{0,15}$/.test(body.nextCursor) && Number.isSafeInteger(Number(body.nextCursor))))) throw new Error('Respuesta de revisión inválida.');
  for(const p of body.payments) {
    if (!object(p) || typeof p.memo !== 'string' || !/^bp[A-Za-z0-9_-]{16}$/.test(p.memo) || typeof p.destination !== 'string' || !/^G[A-Z2-7]{55}$/.test(p.destination) || typeof p.amount !== 'string' || !/^(?:0|[1-9][0-9]*)\.[0-9]{7}$/.test(p.amount) || typeof p.createdAt !== 'string' || !Number.isFinite(Date.parse(p.createdAt)) || typeof p.expiresAt !== 'string' || !Number.isFinite(Date.parse(p.expiresAt)) || typeof p.verifiedAt !== 'string' || !Number.isFinite(Date.parse(p.verifiedAt)) || typeof p.transactionHash !== 'string' || !/^[0-9a-f]{64}$/.test(p.transactionHash) || typeof p.operationId !== 'string' || !/^[0-9]+$/.test(p.operationId) || !Number.isSafeInteger(p.ledger) || Number(p.ledger) <= 0) throw new Error('Datos de revisión inválidos.');
  }
  return body as ReviewPage;
}
