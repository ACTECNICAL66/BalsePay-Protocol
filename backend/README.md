# Backend API

Node.js 22.13+ (repository `.nvmrc` baseline) and npm are required. This backend uses Node's built-in SQLite module and stores its database at `backend/data/balsepay.sqlite` by default. The process needs `BALSEPAY_API_KEY` (minimum 32 random bytes) for the existing merchant/payment API, even if you only want to use the community endpoints; keep it server-side and never put it in Vite variables or browser code.

From `backend/`:

```bash
npm ci
BALSEPAY_API_KEY="$(node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64url"))')" HOST=127.0.0.1 PORT=8787 npm start
```

In another terminal, run the frontend with `cd frontend && npm ci && npm run dev`. Vite proxies `/api` to the backend. For a separately hosted frontend, set the public build-time `VITE_COMMUNITY_API_BASE` to the backend origin and set backend `BALSEPAY_COMMUNITY_ORIGIN` to the exact frontend origin (scheme and host, no path); the server will allow only that CORS origin for community endpoints. Do not put `BALSEPAY_API_KEY` in any `VITE_*` variable. A persistent backend database is required for nicknames and messages to be shared across browser sessions. Protect and back up the SQLite file as operational data.

## Health checks

- `GET /health/live` confirms the Node process can answer HTTP requests.
- `GET /health/ready` runs a minimal SQLite read and returns `503` if the database cannot be queried.

These endpoints return only a generic status, are non-cached, and do not expose secrets or database details. They are probes for an external monitor/orchestrator; they do not monitor Horizon, webhook delivery, alert maintainers, or guarantee payment availability. Configure TLS termination, alerting, and dependency monitoring at the hosting layer before any public pilot.

## Community API

- `GET /api/chat`: latest 50 messages, oldest to newest; public.
- `GET /api/profile?address=G...`: nickname lookup for a Stellar public key.
- `GET /api/chat/challenge?address=G...&action=profile|message`: short-lived, single-use nonce.
- `POST /api/profile`: `{ address, nonce, signature, nickname }`.
- `POST /api/chat`: `{ address, nonce, signature, content }`.

Writes are signed using Stellar SEP-53 (`Freighter signMessage`) over the exact string `BalsePay Community v1\n{nonce}\n{address}\n{action}\n{payload}`; `action` is `profile` or `message`, and `payload` is the trimmed nickname or message content. Signatures are verified against the supplied Ed25519 public key. The nonce expires in two minutes and cannot be reused. Nicknames are unique case-insensitively and restricted to 3–20 ASCII letters/digits. Message content is limited to 280 characters. An in-memory per-public-key limit allows at most six successful signed writes per rolling minute; restart clears this limit. This is a prototype control, not a complete production anti-abuse system.

The feed uses periodic polling, not realtime delivery. Content is public, unencrypted, and not private. Use HTTPS in any public deployment. Do not log or retain private keys, wallet secrets, or signature credentials. `npm test` runs unit and integration tests using local SQLite fixtures; it does not submit blockchain transactions.
