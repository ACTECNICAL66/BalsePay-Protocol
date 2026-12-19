import { useEffect, useState } from 'react';
import { ArrowRightLeft, RefreshCw } from 'lucide-react';
import './fiat-converter.css';

type Currency = 'USD' | 'ARS';
type Quote = { USD: number; ARS: number; fetchedAt: number };
const QUOTE_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=stellar&vs_currencies=usd%2Cars';

export function formatXlm(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0.0000001 || amount > 922_337_203_685.4775807) throw new Error('La conversión queda fuera del rango de un monto XLM válido.');
  return amount.toFixed(7).replace(/0+$/, '').replace(/\.$/, '');
}

export default function FiatXlmConverter({ onApply, label = 'Convertir a XLM' }: { onApply: (amount: string) => void; label?: string }) {
  const [currency, setCurrency] = useState<Currency>('ARS');
  const [amount, setAmount] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function refresh() {
    setLoading(true); setError('');
    try {
      const response = await fetch(QUOTE_URL, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error('No se pudo consultar el precio de XLM.');
      const data: unknown = await response.json();
      if (!data || typeof data !== 'object' || !('stellar' in data) || !data.stellar || typeof data.stellar !== 'object') throw new Error('La respuesta del precio no es válida.');
      const prices = data.stellar as Record<string, unknown>;
      if (typeof prices.usd !== 'number' || !Number.isFinite(prices.usd) || prices.usd <= 0 || typeof prices.ars !== 'number' || !Number.isFinite(prices.ars) || prices.ars <= 0) throw new Error('La cotización ARS/USD no está disponible.');
      setQuote({ USD: prices.usd, ARS: prices.ars, fetchedAt: Date.now() });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Cotización no disponible.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); const timer = window.setInterval(() => void refresh(), 60_000); return () => window.clearInterval(timer); }, []);
  const parsed = Number(amount.replace(',', '.'));
  const price = quote?.[currency];
  const xlm = price && Number.isFinite(parsed) && parsed > 0 ? parsed / price : null;
  let converted = '';
  try { if (xlm) converted = formatXlm(xlm); } catch { /* Show unavailable for values outside decimal precision. */ }
  return <section className="fiat-xlm" aria-label="Conversor indicativo de pesos o dólares a XLM">
    <div className="fiat-xlm-head"><strong><ArrowRightLeft size={14}/> Conversor fiat → XLM</strong><button type="button" onClick={() => void refresh()} disabled={loading} aria-label="Actualizar precio de XLM"><RefreshCw size={13} className={loading ? 'is-spinning' : ''}/></button></div>
    <div className="fiat-xlm-row"><label>Moneda<input inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} placeholder={currency === 'ARS' ? 'Ej. 10.000' : 'Ej. 25.00'} aria-label={`Monto en ${currency}`}/></label><label>Unidad<select value={currency} onChange={event => setCurrency(event.target.value as Currency)}><option value="ARS">ARS · pesos</option><option value="USD">USD · dólares</option></select></label></div>
    <div className="fiat-xlm-result" aria-live="polite"><span>Equivalencia indicativa</span><strong>{converted ? `${converted} XLM` : loading && !quote ? 'Consultando…' : '—'}</strong><small>{price && quote ? `1 XLM ≈ ${new Intl.NumberFormat('es-AR', { style: 'currency', currency, maximumFractionDigits: currency === 'ARS' ? 2 : 5 }).format(price)} · ${new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit' }).format(quote.fetchedAt)}` : error || 'Precio de referencia de CoinGecko'}</small></div>
    <button className="fiat-xlm-apply" type="button" disabled={!converted || !quote} onClick={() => converted && onApply(converted)}>{label}</button>
    <small className="fiat-xlm-warning">Solo referencia informativa, no es cotización de cambio ni garantía de ejecución. El monto final se firma y revisa en Freighter.</small>
  </section>;
}
