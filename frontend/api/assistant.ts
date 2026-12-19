import { assistantLimited, createAssistantReply } from '../../backend/src/assistant.js';

type Request = { method?: string; body?: unknown; headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } };
type Response = { setHeader(name: string, value: string): void; status(code: number): Response; json(value: unknown): void; end(): void };
export default async function handler(req: Request, res: Response) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Método no permitido.' }); }
  const contentType = req.headers['content-type'];
  if (typeof contentType !== 'string' || !/^application\/json(?:\s*;|$)/i.test(contentType)) return res.status(415).json({ error: 'Se esperaba application/json.' });
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || JSON.stringify(req.body).length > 8192) return res.status(400).json({ error: 'Solicitud inválida.' });
  const forwarded = req.headers['x-forwarded-for'];
  const ip = typeof forwarded === 'string' ? forwarded.split(',').at(-1)?.trim() : req.socket?.remoteAddress ?? 'unknown';
  if (assistantLimited(ip)) return res.status(429).json({ error: 'Alcanzaste el límite temporal del asistente. Probá en un minuto.' });
  try { return res.status(200).json(await createAssistantReply(req.body as { message: string; market?: unknown })); }
  catch (error) {
    const status = error && typeof error === 'object' && 'status' in error && typeof error.status === 'number' ? error.status : 502;
    const message = error instanceof Error ? error.message : 'No se pudo consultar al asistente.';
    return res.status(status).json({ error: message });
  }
}
