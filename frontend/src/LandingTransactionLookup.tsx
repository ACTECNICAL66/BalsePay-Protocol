import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Search, ShieldCheck } from 'lucide-react';
import './landing-liquid.css';

type Network = 'testnet' | 'mainnet';
type Props = { language?: 'es' | 'en'; onLookup?: (hash: string, network: Network) => void };
export function normalizeTransactionHash(value: string): string | null {
  const normalized = value.trim();
  return /^[a-f\d]{64}$/i.test(normalized) ? normalized : null;
}

export function transactionReceiptUrl(hash: string, network: Network): string {
  return `?receipt=${encodeURIComponent(hash)}&network=${network}`;
}

const labels = {
  es: { eyebrow: 'CONSULTA PÚBLICA · SOLO LECTURA', title: '¿Ya tenés un hash?', body: 'Consultá el estado y las operaciones públicas en Horizon. Una coincidencia en red no confirma el propósito comercial del pago.', placeholder: 'Pegá el hash de transacción (64 caracteres)', button: 'Verificar hash', testnet: 'Testnet', mainnet: 'Mainnet', invalid: 'Ingresá un hash hexadecimal válido de 64 caracteres.' },
  en: { eyebrow: 'PUBLIC LOOKUP · READ ONLY', title: 'Have a transaction hash?', body: 'Look up its public Horizon status and operations. A network record does not prove the commercial purpose of a payment.', placeholder: 'Paste transaction hash (64 characters)', button: 'Verify hash', testnet: 'Testnet', mainnet: 'Mainnet', invalid: 'Enter a valid 64-character hexadecimal hash.' },
};

export function LandingTransactionLookup({ language = 'es', onLookup }: Props) {
  const [hash, setHash] = useState('');
  const [network, setNetwork] = useState<Network>('testnet');
  const [error, setError] = useState('');
  const text = labels[language];
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeTransactionHash(hash);
    if (!normalized) { setError(text.invalid); return; }
    setError('');
    if (onLookup) onLookup(normalized, network);
    else window.location.assign(transactionReceiptUrl(normalized, network));
  };
  return <section className="bp-lookup" aria-labelledby="bp-lookup-title">
    <div className="bp-lookup-copy"><span className="bp-lookup-eyebrow"><ShieldCheck size={14}/>{text.eyebrow}</span><h2 id="bp-lookup-title">{text.title}</h2><p>{text.body}</p></div>
    <form className="bp-lookup-form" onSubmit={submit} noValidate>
      <label className="bp-lookup-label" htmlFor="bp-lookup-hash">{text.placeholder}</label>
      <div className="bp-lookup-controls"><input id="bp-lookup-hash" value={hash} onChange={event => { setHash(event.target.value); if (error) setError(''); }} autoComplete="off" spellCheck={false} inputMode="text" aria-invalid={Boolean(error)} aria-describedby={error ? 'bp-lookup-error' : undefined} placeholder={text.placeholder}/><div className="bp-network-switch" role="group" aria-label={language === 'es' ? 'Red a consultar' : 'Network to query'}><button type="button" aria-pressed={network === 'testnet'} className={network === 'testnet' ? 'selected' : ''} onClick={() => setNetwork('testnet')}>{text.testnet}</button><button type="button" aria-pressed={network === 'mainnet'} className={network === 'mainnet' ? 'selected' : ''} onClick={() => setNetwork('mainnet')}>{text.mainnet}</button></div><button className="bp-lookup-submit" type="submit"><Search size={16}/><span>{text.button}</span><ArrowUpRight size={14}/></button></div>
      {error && <p className="bp-lookup-error" id="bp-lookup-error" role="alert">{error}</p>}
    </form>
  </section>;
}
