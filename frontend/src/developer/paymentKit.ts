export type PaymentKitDetails = {
  brand: string;
  network: 'testnet' | 'mainnet';
  amount: string;
  asset: string;
  destination: string;
  memo: string;
  uri: string;
  qrSvg: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

/** Self-contained merchant handout. SEP-7 links only open a compatible wallet; they never sign or send. */
export function createPaymentKitHtml(details: PaymentKitDetails): string {
  const brand = details.brand.trim() || 'BalsePay';
  if (brand.length > 80) throw new Error('El nombre visible no puede superar 80 caracteres.');
  if (!details.uri.startsWith('web+stellar:pay?') || details.uri.length > 4000) throw new Error('La solicitud SEP-7 no es válida.');
  if (!/^<svg\b[\s\S]*<\/svg>$/.test(details.qrSvg.trim())) throw new Error('No se pudo preparar el QR de la solicitud.');
  const networkLabel = details.network === 'mainnet' ? 'Stellar Mainnet · fondos reales' : 'Stellar Testnet · sin valor real';
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(brand)} · Solicitud Stellar</title><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#f2f7f3;color:#1c3023;font:16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}.card{max-width:620px;margin:5vh auto;padding:clamp(22px,5vw,42px);border:1px solid #dce9df;border-radius:22px;background:#fff;box-shadow:0 16px 50px #1c40200f}.brand{color:#348253;font-size:.8rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.network{display:inline-block;margin:12px 0;padding:5px 9px;border-radius:20px;background:#edf5ee;color:#45634d;font-size:.78rem;font-weight:700}.amount{font-size:2rem;font-weight:850}.meta{overflow-wrap:anywhere;color:#607267;font-size:.9rem}svg{display:block;width:min(100%,220px);height:auto;margin:20px auto;padding:10px;background:#fff;border:1px solid #e1e9e3;border-radius:12px}.button{display:block;margin:14px auto;padding:13px 18px;border:0;border-radius:10px;background:#338653;color:white;text-align:center;text-decoration:none;font-weight:800}.note{padding:12px;border-radius:9px;background:#fff7e8;color:#765c2e;font-size:.84rem}</style></head>
<body><main class="card"><div class="brand">${escapeHtml(brand)} · BalseKit for Stellar</div><span class="network">${networkLabel}</span><h1>Solicitud de pago</h1><p class="meta"><strong>¿Qué es BalseKit?</strong> Una ficha de cobro descargable de BalsePay para compartir o imprimir. No es una wallet ni procesa pagos: muestra una solicitud SEP-7 para que cada persona la revise y apruebe desde su propia wallet compatible.</p><ol class="meta"><li>Escaneá el QR o abrí el enlace.</li><li>En tu wallet, confirmá red, destino, activo, monto y memo.</li><li>Firmá solo si reconocés y aceptás todos los datos.</li><li>Consultá el hash en el explorador para revisar el estado; esta ficha por sí sola no confirma el pago.</li></ol><div class="amount">${escapeHtml(details.amount || 'A definir')} ${escapeHtml(details.asset)}</div><p class="meta"><strong>Destino:</strong> ${escapeHtml(details.destination)}</p><p class="meta"><strong>Memo:</strong> ${escapeHtml(details.memo || 'Sin memo')}</p>${details.qrSvg}<a class="button" href="${escapeHtml(details.uri)}">Abrir solicitud en una wallet compatible</a><p class="note">Antes de confirmar, verificá red, destino, activo, importe y memo en tu wallet. El QR y enlace no confirman ni envían el pago. ${details.network === 'mainnet' ? 'Mainnet puede mover fondos reales.' : 'Esta solicitud corresponde a Testnet y no tiene valor real.'}</p></main></body></html>`;
}

export function downloadPaymentKit(details: PaymentKitDetails): void {
  const blob = new Blob([createPaymentKitHtml(details)], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = `balsekit-stellar-${details.network}.html`;
    link.click();
  } finally { URL.revokeObjectURL(url); }
}
