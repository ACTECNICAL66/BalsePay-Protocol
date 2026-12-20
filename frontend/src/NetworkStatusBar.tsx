import { useEffect, useState } from 'react';
import { Activity, CircleAlert, RefreshCw } from 'lucide-react';
import type { Network } from './types/protocol';
import { NETWORKS } from './config/networks';
import './network-status-bar.css';

type FeeSnapshot = { baseFee: number; p90Fee: number };
type Status = { latencyMs: number | null; fee: FeeSnapshot | null; checkedAt: number | null; error: boolean };

export function parseHorizonFeeStats(value: unknown): FeeSnapshot {
  if (!value || typeof value !== 'object') throw new Error('Respuesta fee_stats inválida.');
  const payload = value as Record<string, unknown>;
  const baseFee = Number(payload.last_ledger_base_fee);
  const charged = payload.fee_charged && typeof payload.fee_charged === 'object' ? payload.fee_charged as Record<string, unknown> : {};
  const p90Fee = Number(charged.p90);
  if (!Number.isSafeInteger(baseFee) || baseFee < 0 || !Number.isSafeInteger(p90Fee) || p90Fee < 0) throw new Error('Horizon devolvió tarifas inválidas.');
  return { baseFee, p90Fee };
}

export function NetworkStatusBar({ network }: { network: Network }) {
  const [status, setStatus] = useState<Status>({ latencyMs: null, fee: null, checkedAt: null, error: false });
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    let active = true;
    let inFlight = false;
    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      const started = performance.now();
      try {
        const response = await fetch(`${NETWORKS[network].horizon}/fee_stats`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
        if (!response.ok) throw new Error('Horizon no disponible.');
        const fee = parseHorizonFeeStats(await response.json());
        if (active) setStatus({ latencyMs: Math.round(performance.now() - started), fee, checkedAt: Date.now(), error: false });
      } catch {
        if (active) setStatus(previous => ({ ...previous, latencyMs: Math.round(performance.now() - started), checkedAt: Date.now(), error: true }));
      } finally { inFlight = false; }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [network, refreshKey]);
  const ago = status.checkedAt ? new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(status.checkedAt) : 'Consultando';
  return <aside className={`network-status-bar${status.error ? ' has-error' : ''}`} aria-label="Estado de la red Stellar" aria-live="polite">
    <span className="nsb-network"><i className={`network-dot ${network}`}/> STELLAR · {network === 'testnet' ? 'TESTNET' : 'MAINNET'}</span>
    <span className="nsb-item"><Activity size={13}/> Horizon <b>{status.latencyMs == null ? '—' : `${status.latencyMs} ms`}</b></span>
    <span className="nsb-item">Tarifa base <b>{status.fee ? `${status.fee.baseFee} stroops` : '—'}</b></span>
    <span className="nsb-item nsb-p90">P90 <b>{status.fee ? `${status.fee.p90Fee} stroops` : '—'}</b></span>
    {status.error && <span className="nsb-error"><CircleAlert size={13}/> Sin respuesta</span>}
    <span className="nsb-time">{ago}</span>
    <button type="button" onClick={() => setRefreshKey(value => value + 1)} aria-label="Actualizar estado de Horizon" title="Actualizar estado de Horizon"><RefreshCw size={13}/></button>
  </aside>;
}
