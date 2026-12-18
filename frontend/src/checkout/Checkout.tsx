import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { validateCheckout, type CheckoutData } from './checkoutData';
import './checkout.css';

export default function Checkout({ token }: { token: string }) {
  const [checkout, setCheckout] = useState<CheckoutData | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) { setError('Enlace de checkout inválido.'); return () => controller.abort(); }
    fetch(`/api/v1/checkouts/${encodeURIComponent(token)}`, { signal: controller.signal, cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(async res => { if (!res.ok) throw new Error(res.status === 404 ? 'Solicitud no encontrada.' : 'No se pudo consultar la solicitud.'); return validateCheckout(await res.json()); })
      .then(setCheckout).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudo consultar la solicitud.'); });
    return () => controller.abort();
  }, [token, revision]);
  const refresh = () => { setCheckout(null); setError(''); setRevision(n => n + 1); };
  return <main id="contenido-principal" className="checkout-page"><article className="checkout-panel">
    <span className="checkout-brand">balse<span>pay</span> · TESTNET</span><h1>Solicitud de pago</h1>
    <p className="checkout-warning"><strong>Solo Testnet.</strong> No usa fondos reales. La verificación depende del servidor y Horizon Testnet; puede requerir intervención manual. Actualizá el estado para consultarlo.</p>
    {error ? <p role="alert">{error}</p> : !checkout ? <p role="status">Cargando solicitud…</p> : <>
      <p className="checkout-amount">{checkout.amount} <span>XLM</span></p>
      {checkout.description && <p>{checkout.description}</p>}
      <dl><dt>Red</dt><dd>Stellar Testnet</dd><dt>Destino</dt><dd>{checkout.destination}</dd><dt>Memo de texto</dt><dd>{checkout.memo}</dd><dt>Estado</dt><dd>{checkout.status === 'verified' ? 'Verificado por el servidor mediante Horizon Testnet' : 'No verificado'}</dd></dl>
      {checkout.status === 'verified' ? <>
        <p>Resultado guardado en el momento de la consulta. Testnet puede reiniciarse; revisá la evidencia antes de confiar en ella.</p>
        <dl><dt>Hash</dt><dd>{checkout.verification.transactionHash}</dd><dt>Ledger</dt><dd>{checkout.verification.ledger}</dd><dt>Verificado</dt><dd>{checkout.verification.verifiedAt}</dd></dl>
        <p><a href={`https://stellar.expert/explorer/testnet/tx/${checkout.verification.transactionHash}`} target="_blank" rel="noopener noreferrer">Ver transacción en Stellar Expert</a></p>
      </> : <>
        <p>Revisá destino, monto, memo y red en una wallet compatible antes de aprobar. El memo ayuda a identificar la solicitud, pero no confirma el pago.</p>
        <QRCodeSVG value={checkout.uri} size={168} title="Solicitud de pago Stellar Testnet"/>
        <p><a className="checkout-button" href={checkout.uri}>Abrir en una wallet compatible</a></p>
        <label>URI SEP-7<textarea readOnly value={checkout.uri} rows={4} onFocus={e => e.currentTarget.select()} /></label>
      </>}
      <p className="checkout-fine">Este enlace de checkout es privado para quien lo posea. No compartas claves privadas ni secretos.</p>
    </>}
    <button type="button" className="checkout-refresh" onClick={refresh}>Actualizar estado</button>
  </article></main>;
}
