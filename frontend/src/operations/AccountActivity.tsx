import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, LoaderCircle, RefreshCw } from 'lucide-react';
import { transactionUrl } from '../config/networks';
import type { Network } from '../types/protocol';
import { fetchAccountActivity, type NetworkTransaction } from '../lib/accountActivity';
import './account-activity.css';

export function AccountActivity({ address, network }: { address: string; network: Network }) {
  const [transactions, setTransactions] = useState<NetworkTransaction[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [assetFilter, setAssetFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const requestId = useRef(0);
  useEffect(() => { requestId.current += 1; setTransactions([]); setCursor(null); setError(''); setUpdatedAt(null); setLoading(false); setAssetFilter('all'); }, [address, network]);

  async function load(more = false) {
    if (!address || loading) return;
    const currentRequest = ++requestId.current;
    setLoading(true); setError('');
    try {
      const page = await fetchAccountActivity(network, address, more ? cursor : null);
      if (currentRequest !== requestId.current) return;
      setTransactions(current => more ? [...current, ...page.transactions.filter(row => !current.some(existing => existing.hash === row.hash))] : page.transactions);
      setCursor(page.nextCursor); setUpdatedAt(new Date());
    } catch (cause) { if (currentRequest === requestId.current) setError(cause instanceof Error ? cause.message : 'No se pudo consultar Horizon.'); }
    finally { if (currentRequest === requestId.current) setLoading(false); }
  }

  const filtered = useMemo(() => transactions.filter(transaction => {
    const statusMatches = statusFilter === 'all' || (statusFilter === 'success' ? transaction.successful : !transaction.successful);
    const dateMatches = !fromDate || transaction.createdAt.slice(0, 10) >= fromDate;
    const assetMatches = assetFilter === 'all' || transaction.assetKey === assetFilter;
    return statusMatches && dateMatches && assetMatches;
  }), [transactions, statusFilter, assetFilter, fromDate]);
  const availableAssets = useMemo(() => [...new Map(transactions.map(transaction => [transaction.assetKey, transaction.assetLabel])).entries()], [transactions]);

  return <section className="chain-activity" aria-labelledby="chain-activity-title">
    <div className="chain-activity-heading"><div><span className="chain-activity-kicker">FUENTE DE RED · {network.toUpperCase()}</span><h3 id="chain-activity-title">Pagos consultados en Horizon</h3><p>Operaciones de pago que Horizon devuelve para esta cuenta (no incluye todos los tipos de operación). Los resultados dependen del servicio.</p></div><button type="button" onClick={() => void load(false)} disabled={!address || loading}><span>{loading ? <LoaderCircle size={15} className="spin"/> : <RefreshCw size={15}/>}</span>{transactions.length ? 'Actualizar' : 'Consultar red'}</button></div>
    {!address ? <p className="chain-activity-state">Conectá una cuenta para consultar su actividad pública.</p> : <>
      {updatedAt && <small className="chain-activity-updated">Consulta local: {updatedAt.toLocaleString('es-AR')}</small>}
      {error && <p className="chain-activity-error" role="alert">{error} No se mezcló con los recibos guardados en este navegador.</p>}
      <div className="chain-activity-filters"><label>Estado<select value={statusFilter} onChange={event => setStatusFilter(event.target.value as typeof statusFilter)}><option value="all">Todos</option><option value="success">Éxito</option><option value="failed">Fallidas</option></select></label><label>Activo<select value={assetFilter} onChange={event => setAssetFilter(event.target.value)}><option value="all">Todos los activos</option>{availableAssets.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>Desde<input type="date" value={fromDate} onChange={event => setFromDate(event.target.value)}/></label><small>{filtered.length} de {transactions.length} pagos cargados</small></div>
      {transactions.length === 0 && !loading ? <p className="chain-activity-state">{updatedAt ? 'Horizon no devolvió transacciones para esta consulta.' : 'Seleccioná “Consultar red” para cargar actividad pública. No se carga automáticamente.'}</p> : filtered.length === 0 ? <p className="chain-activity-state">No hay resultados con esos filtros.</p> : <ul className="chain-activity-list">{filtered.map(transaction => <li key={transaction.hash}><span className={`chain-activity-status ${transaction.successful ? 'success' : 'failed'}`}>{transaction.successful ? 'Confirmada' : 'Fallida'}</span><div className="chain-activity-info"><strong>{transaction.amount} {transaction.assetLabel}</strong><strong>{new Date(transaction.createdAt).toLocaleString('es-AR')}</strong><small>{transaction.sourceAccount.slice(0, 7)}…{transaction.sourceAccount.slice(-5)} → {transaction.destination.slice(0, 7)}…{transaction.destination.slice(-5)}{transaction.ledger ? ` · Ledger ${transaction.ledger}` : ''}</small><small>{transaction.paymentType} · {transaction.assetLabel}</small></div><a href={transactionUrl(network, transaction.hash)} target="_blank" rel="noreferrer" aria-label={`Abrir transacción ${transaction.hash} en explorador`}><ExternalLink size={16}/></a></li>)}</ul>}
      {cursor && <button className="chain-activity-more" type="button" onClick={() => void load(true)} disabled={loading}>{loading ? 'Cargando…' : 'Cargar 20 más'}</button>}
    </>}
    <p className="chain-activity-note">Vista consultada desde Horizon, separada del historial local de BalsePay. Una transacción fallida no equivale a un pago liquidado.</p>
  </section>;
}
