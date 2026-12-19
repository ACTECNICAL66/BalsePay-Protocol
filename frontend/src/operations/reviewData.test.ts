import { afterEach, expect, it, vi } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { fetchReviewRequired } from './reviewData';
const destination=Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(4)).publicKey();
const row={destination,memo:'bp1234567890abcdef',amount:'1.0000000',createdAt:'2026-01-01T00:00:00Z',expiresAt:'2026-01-01T00:30:00Z',verifiedAt:'2026-01-01T00:31:00Z',transactionHash:'a'.repeat(64),operationId:'1',ledger:123};
afterEach(()=>vi.unstubAllGlobals());
it('retrieves a scoped review page without leaking the API key in the URL',async()=>{
 const mock=vi.fn().mockResolvedValue(new Response(JSON.stringify({payments:[row],nextCursor:'123'})));vi.stubGlobal('fetch',mock);
 expect((await fetchReviewRequired('private-key','50')).payments[0].transactionHash).toBe(row.transactionHash);
 expect(mock.mock.calls[0][0]).toBe('/api/v1/review-required?before=50');expect(mock.mock.calls[0][1].headers.Authorization).toBe('Bearer private-key');
});
it('rejects malformed review pages and cursors',async()=>{
 const mock=vi.fn().mockResolvedValue(new Response(JSON.stringify({payments:[{...row,transactionHash:'invalid'}],nextCursor:null})));vi.stubGlobal('fetch',mock);
 await expect(fetchReviewRequired('key')).rejects.toThrow();await expect(fetchReviewRequired('key','../bad')).rejects.toThrow();
});
