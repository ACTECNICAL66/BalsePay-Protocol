import balsepayLogo from './assets/balsepay-logo.webp';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { toggleThemeWithMotion } from './lib/themeTransition';
import { Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, BookOpen, Bookmark, Check, ChevronDown, Gamepad2, CircleHelp, Clipboard, Copy, CreditCard, Download, Droplets, ExternalLink, Eye, EyeOff, FileText, Fingerprint, Globe2, LayoutDashboard, Link2, LoaderCircle, LockKeyhole, LogOut, Plus, QrCode, RefreshCw, Send, ShieldCheck, Sparkles, Trash2, TrendingUp, Upload, Wallet, X } from 'lucide-react';
import type { AssetBalance, InvoiceData, Network, OperationStatus, SplitRecipient, StellarAsset, TxReceipt } from './types/protocol';
import { TESTNET_EURC, TESTNET_USDC } from './config/assets';
const FiatXlmConverter = lazy(() => import('./payments/FiatXlmConverter'));
import { formatAmount, parseAmount } from './lib/validators';
import { openIncomingPaymentStream, type IncomingPaymentNotice } from './lib/horizonPaymentStream';
import BalseOrbit from './BalseOrbit';
import CommunityPanel from './community/CommunityPanel';
import SystemIsland from './SystemIsland';
import { WorkspaceDock, WorkspaceTabs, type MainWorkspace } from './WorkspaceNavigation';
const AssistantDrawer = lazy(() => import('./assistant/AssistantDrawer'));
import { splitDraft, type AssistantDraft } from './assistant/assistantData';
import type { AgentAction, MarketAsset } from './lib/balseAgent';
import { createInvoiceLink, parseInvoiceLink } from './lib/qrInvoice';
import { NETWORKS, transactionUrl } from './config/networks';
import { resolveSplit, validateMemo } from './lib/validators';
import { summarizePayment } from './lib/paymentPreview';
import { findDuplicateDestinations } from './lib/duplicateDestinations';
import { checkRecipientTrustlines, type RecipientTrustlineResult } from './lib/recipientTrustlines';
import { downloadBatchReceiptCsv } from './lib/batchReceiptCsv';
import { createBatchPreflightManifest, downloadBatchPreflightManifest } from './lib/batchPreflightManifest';
import { fetchRecommendedOperationFee, formatEstimatedPaymentFee } from './lib/paymentFee';
import { dailyRecordedSpend, describePaymentPolicy, evaluatePaymentPolicy, type PaymentPolicy } from './lib/paymentPolicy';
import { ThemeToggle } from './ThemeToggle';
import { FirstUseGuide } from './FirstUseGuide';

import { NetworkStatusBar } from './NetworkStatusBar';
import { AccountActivity } from './operations/AccountActivity';
import { QuickLaunch } from './QuickLaunch';
import { clearLastWallet, readLastWallet, readNetwork, saveLastWallet, saveNetwork } from './lib/session';
import PaymentStepper from './payments/PaymentStepper';
import { OnChainEvidence } from './developer/OnChainEvidence';
import { proposalToPaymentDraft, validatePaymentProposal, type PaymentProposal } from './lib/paymentProposal';
import { makePaymentTemplate, parsePaymentTemplates, PAYMENT_TEMPLATES_KEY, type PaymentTemplate } from './lib/paymentTemplates';
import { parsePaymentCsv } from './lib/paymentCsv';
import { parseQuickFill } from './lib/quickFill';

import type { Theme } from './ThemeToggle';
import Landing from './Landing';
import DesignPreview from './DesignPreview';
const DeveloperHub = lazy(() => import('./developer/DeveloperHub'));
const Checkout = lazy(() => import('./checkout/Checkout'));
const DirectCheckout = lazy(() => import('./checkout/DirectCheckout'));
const EscrowCheckout = lazy(() => import('./checkout/EscrowCheckout'));
const ReceiptViewer = lazy(() => import('./checkout/ReceiptViewer'));
const MarketStats = lazy(() => import('./MarketStats').then(module => ({ default: module.MarketStats })));

const AccountPortfolio = lazy(() => import('./AccountPortfolio').then(module => ({ default: module.AccountPortfolio })));

const LiveCandleChart = lazy(() => import('./market/LiveCandleChart').then(module => ({ default: module.LiveCandleChart })));
const VaultDashboard = lazy(() => import('./VaultDashboard').then(module => ({ default: module.VaultDashboard })));
const VirtualCard = lazy(() => import('./cards/VirtualCard'));
const ProtocolDocs = lazy(() => import('./docs/ProtocolDocs'));
const GamesHub = lazy(() => import('./games/GamesHub'));
const WebhookOperations = lazy(() => import('./operations/WebhookOperations'));
import './style.css';
import './workspace-navigation.css';
import './spatial-glass.css';
import './motion.css';
import './payment-policy.css';
import './quick-fill.css';
import './liquid-glass.css';
import './terminal.css';

import './pos.css';


type Row = { destination: string; value: string };
const emptyRow = (): Row => ({ destination: '', value: '' });
const historyKey = 'balsepay.history.v1';
const paymentPolicyKey = 'balsepay.payment-policy.v1';
const emptyPaymentPolicy: PaymentPolicy = { maxBatchAmount: '', maxRecipientAmount: '', dailyLimit: '', allowedDestinations: '' };
function initialPaymentPolicies(): Record<string, PaymentPolicy> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(paymentPolicyKey) ?? 'null');
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([scope, candidate]) => {
      const row = typeof candidate === 'object' && candidate !== null ? candidate as Record<string, unknown> : {};
      return [scope, Object.fromEntries(Object.keys(emptyPaymentPolicy).map(key => [key, typeof row[key] === 'string' ? row[key] : ''])) as unknown as PaymentPolicy];
    }));
  } catch { return {}; }
}
const shortAddress = (value: string) => `${value.slice(0, 6)}...${value.slice(-6)}`;
const statusText: Record<OperationStatus, string> = { idle: 'Listo para operar', review: 'Propuesta cargada para revisar', loading: 'Conectando con la red...', signing: 'Esperando firma en Freighter...', submitting: 'Enviando a la red...', success: 'Transacción confirmada', error: 'Revisá el mensaje de error' };
function initialHistory(): TxReceipt[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(historyKey) ?? '[]');
    return Array.isArray(data) ? data.filter((x): x is TxReceipt => typeof x === 'object' && x !== null && typeof x.hash === 'string' && /^[0-9a-f]{64}$/i.test(x.hash) && (x.network === 'testnet' || x.network === 'mainnet') && typeof x.timestamp === 'number' && Number.isFinite(x.timestamp) && typeof x.summary === 'string' && ['pending', 'success', 'failed'].includes(x.status)).slice(0, 100) : [];
  } catch { return []; }
}
function message(e: unknown): string { return e instanceof Error ? e.message : 'Ocurrió un error inesperado.'; }
function playIncomingPaymentTone(): void {
  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine'; oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.28);
    oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + 0.3);
    oscillator.onended = () => void context.close();
  } catch { /* Audio is optional; visual/Horizon feedback remains available. */ }
}

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem('balsepay.theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* Fall back to system preference when storage is unavailable. */ }
  return 'dark';
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const checkoutToken = new URL(window.location.href).searchParams.get('checkout');
  const [entered, setEntered] = useState(() => { const params = new URL(window.location.href).searchParams; return params.has('destination') || params.get('app') === '1'; });
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try { localStorage.setItem('balsepay.theme', theme); } catch { /* The theme still works for this session. */ }
  }, [theme]);
  const toggleTheme = () => toggleThemeWithMotion(theme, setTheme);
  const enter = (target?: string) => {
    setEntered(true);
    if (target) window.setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 0);
  };
  if (new URL(window.location.href).searchParams.has('design-preview')) return <DesignPreview/>;
  if (new URL(window.location.href).searchParams.has('receipt')) return <ReceiptViewer/>;
  if (checkoutToken !== null) return <Checkout token={checkoutToken}/>;
  if (new URL(window.location.href).searchParams.get('escrow') === 'true') return <EscrowCheckout/>;
  if (new URL(window.location.href).searchParams.has('destination')) return <DirectCheckout/>;
  if (new URL(window.location.href).searchParams.get('operations') === 'webhooks') return <WebhookOperations/>;
  return entered ? <><a className="skip-link" href="#contenido-principal">Saltar al contenido</a><Dashboard theme={theme} onToggleTheme={toggleTheme} onExit={() => setEntered(false)}/></> : <Landing theme={theme} onToggleTheme={toggleTheme} onEnter={enter}/>;
}

function Dashboard({ theme, onToggleTheme, onExit }: { theme: Theme; onToggleTheme: () => void; onExit: () => void }) {
  const [appBooting, setAppBooting] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setAppBooting(false), 420);
    return () => window.clearTimeout(timer);
  }, []);
  const [network, setNetwork] = useState<Network>(() => readNetwork(localStorage));
  useEffect(() => { saveNetwork(localStorage, network); }, [network]);
  const [paymentAsset, setPaymentAsset] = useState<StellarAsset>({ type: 'native' });

  const [activePage, setActivePage] = useState<'home' | 'community' | 'developer' | 'account' | 'market' | 'vault' | 'card' | 'docs' | 'games'>(() => new URL(window.location.href).searchParams.get('market') === '1' ? 'market' : 'home');

  const [address, setAddress] = useState('');
  const [communitySyncedAt, setCommunitySyncedAt] = useState<Date | null>(null);
  const [lastWallet, setLastWallet] = useState<{ address: string; nickname: string } | null>(() => readLastWallet(localStorage));
  const [networkVerified, setNetworkVerified] = useState(false);
  const [balances, setBalances] = useState<AssetBalance[]>([]);
  const [balancesUpdatedAt, setBalancesUpdatedAt] = useState<Date | null>(null);
  const [balanceHidden, setBalanceHidden] = useState(false);
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [quickFillText, setQuickFillText] = useState('');
  const [batchPreflight, setBatchPreflight] = useState<{ key: string; checkedAt: Date; results: RecipientTrustlineResult[]; baseFeeStroops: number } | null>(null);
  const [trustlineLoading, setTrustlineLoading] = useState(false);
  const [duplicateAcknowledgedFor, setDuplicateAcknowledgedFor] = useState('');
  const [paymentImportNotice, setPaymentImportNotice] = useState('');
  const [pastedPaymentRows, setPastedPaymentRows] = useState('');
  const [mode, setMode] = useState<'amount' | 'percentage'>('amount');
  const [total, setTotal] = useState('');
  const [memoType, setMemoType] = useState<'none' | 'text' | 'id'>('none');
  const [memo, setMemo] = useState('');
  const [status, setStatus] = useState<OperationStatus>('idle');
  const [error, setError] = useState('');
  const [history, setHistory] = useState<TxReceipt[]>(initialHistory);
  const [paymentTemplates, setPaymentTemplates] = useState<PaymentTemplate[]>(() => { try { return parsePaymentTemplates(localStorage.getItem(PAYMENT_TEMPLATES_KEY)); } catch { return []; } });
  const [templateName, setTemplateName] = useState('');
  const [paymentPolicies, setPaymentPolicies] = useState<Record<string, PaymentPolicy>>(initialPaymentPolicies);
  const [invoiceAmount, setInvoiceAmount] = useState('');
  const [description, setDescription] = useState('');
  const [invoiceLink, setInvoiceLink] = useState('');
  const [invoiceNotice, setInvoiceNotice] = useState('');
  const [copied, setCopied] = useState('');
  const [incomingNotice, setIncomingNotice] = useState<{ text: string; hash: string; notice: IncomingPaymentNotice } | null>(null);
  const [assistantOpenRequest, setAssistantOpenRequest] = useState(0);
  const [posMode, setPosMode] = useState(false);
  const [posSoundEnabled, setPosSoundEnabled] = useState(false);
  const [marketAssets, setMarketAssets] = useState<MarketAsset[]>([]);
  const keepMarketAssets = useCallback((assets: MarketAsset[]) => setMarketAssets(assets), []);
  const busy = status === 'loading' || status === 'signing' || status === 'submitting';
  const paymentPolicyScope = `${network}:${paymentAsset.type === 'native' ? 'native' : `${paymentAsset.code}:${paymentAsset.issuer}`}`;
  const paymentPolicy = paymentPolicies[paymentPolicyScope] ?? emptyPaymentPolicy;
  const paymentPolicyConfigured = Object.values(paymentPolicy).some(value => value.trim());
  function updatePaymentPolicy(patch: Partial<PaymentPolicy>) {
    setPaymentPolicies(current => ({ ...current, [paymentPolicyScope]: { ...(current[paymentPolicyScope] ?? emptyPaymentPolicy), ...patch } }));
  }
  const nativeBalance = balances.find(b => b.asset.type === 'native');
  const visibleHistory = history.filter(r => r.network === network);
  useEffect(() => {
    if (!address || !networkVerified) return;
    return openIncomingPaymentStream(network, address, notice => {
      setIncomingNotice({ text: `Pago recibido en ${network.toUpperCase()}: ${notice.amount} ${notice.asset}.`, hash: notice.transactionHash, notice });
      if (posSoundEnabled) playIncomingPaymentTone();
      void import('./lib/wallet').then(({ getBalances }) => getBalances(network, address)).then(nextBalances => { setBalances(nextBalances); setBalancesUpdatedAt(new Date()); }).catch(() => {});
    });
  }, [address, network, networkVerified, posSoundEnabled]);
  useEffect(() => {
    if (!posMode) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setPosMode(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape); };
  }, [posMode]);
  const paymentPreview = useMemo(() => {
    const recipients: SplitRecipient[] = rows.map(row => mode === 'amount'
      ? { destination: row.destination.trim(), amount: row.value.trim() }
      : { destination: row.destination.trim(), percentage: row.value.trim() });
    try { return summarizePayment(recipients, total.trim()); } catch { return null; }
  }, [rows, mode, total]);
  const policyReview = useMemo(() => {
    if (!paymentPreview) return null;
    try {
      const recipients: SplitRecipient[] = rows.map(row => mode === 'amount'
        ? { destination: row.destination.trim(), amount: row.value.trim() }
        : { destination: row.destination.trim(), percentage: row.value.trim() });
      const resolved = resolveSplit(recipients, total.trim());
      const spentToday = address ? dailyRecordedSpend(history, network, address, paymentAsset) : '0';
      try { return { spentToday, ...evaluatePaymentPolicy(resolved, paymentPolicy, spentToday) }; }
      catch { return { spentToday, total: '', allowed: false, violations: ['Hay un monto o límite con formato inválido. Corregilo antes de continuar.'] }; }
    } catch { return null; }
  }, [paymentPreview, rows, mode, total, address, history, network, paymentAsset, paymentPolicy]);
  const duplicateDestinations = useMemo(() => findDuplicateDestinations(rows.map(row => row.destination)), [rows]);
  const duplicateSignature = JSON.stringify(duplicateDestinations.map(group => [group.destination.toUpperCase(), group.rowNumbers]));
  const duplicateAcknowledged = duplicateDestinations.length === 0 || duplicateAcknowledgedFor === duplicateSignature;
  const batchPreflightKey = JSON.stringify([network, paymentAsset, address, mode, total.trim(), paymentPolicy, policyReview, duplicateAcknowledged, rows.map(row => [row.destination.trim(), row.value.trim()])]);
  const currentBatchPreflight = batchPreflight?.key === batchPreflightKey ? batchPreflight : null;
  const currentTrustlineResults = currentBatchPreflight?.results ?? null;
  const trustlineBlocked = paymentAsset.type === 'credit' && (!currentTrustlineResults || currentTrustlineResults.some(result => result.status !== 'ready'));

  async function runBatchPreflight() {
    setError(''); setTrustlineLoading(true); setBatchPreflight(null);
    try {
      const recipients = resolveSplit(rows.map(row => mode === 'amount'
        ? { destination: row.destination.trim(), amount: row.value.trim() }
        : { destination: row.destination.trim(), percentage: row.value.trim() }), total.trim());
      const resultsPromise = paymentAsset.type === 'credit'
        ? checkRecipientTrustlines(network, paymentAsset, recipients.map(recipient => recipient.destination))
        : Promise.resolve(recipients.map(recipient => ({ address: recipient.destination, status: 'not_required' as const })));
      const [results, baseFeeStroops] = await Promise.all([resultsPromise, fetchRecommendedOperationFee(network)]);
      setBatchPreflight({ key: batchPreflightKey, checkedAt: new Date(), results, baseFeeStroops });
    } catch (e) { setError(`No se pudo completar el preflight: ${message(e)}`); }
    finally { setTrustlineLoading(false); }
  }

  function exportBatchPreflight() {
    if (!currentBatchPreflight || !policyReview) return;
    try {
      const resolved = resolveSplit(rows.map(row => mode === 'amount'
        ? { destination: row.destination.trim(), amount: row.value.trim() }
        : { destination: row.destination.trim(), percentage: row.value.trim() }), total.trim());
      const manifest = createBatchPreflightManifest({
        network, asset: paymentAsset, source: address, recipients: resolved, trustlines: currentBatchPreflight.results,
        baseFeeStroopsPerOperation: currentBatchPreflight.baseFeeStroops,
        policy: { allowed: policyReview.allowed, violations: policyReview.violations },
        duplicateAcknowledged: duplicateAcknowledged,
        generatedAt: currentBatchPreflight.checkedAt,
      });
      downloadBatchPreflightManifest(manifest);
    } catch (e) { setError(`No se pudo exportar el manifiesto: ${message(e)}`); }
  }

  useEffect(() => {
    if (!new URL(window.location.href).searchParams.has('destination')) return;
    try {
      const invoice = parseInvoiceLink(window.location.href);
      if (invoice.asset.type === 'credit' && invoice.network !== 'testnet') throw new Error('Este enlace solicita un activo emitido que no está habilitado en esa red.');
      setNetwork(invoice.network); setPaymentAsset(invoice.asset); setRows([{ destination: invoice.destination, value: invoice.amount ?? '' }]);
      if (invoice.memo) { setMemoType(invoice.memo.type); setMemo(invoice.memo.value); }
      setInvoiceNotice(`Solicitud recibida${invoice.description ? `: ${invoice.description}` : ''}. Verificá todos los datos antes de enviar.`);
    } catch (e) { setError(`Link inválido: ${message(e)}`); }
  }, []);
  useEffect(() => { try { localStorage.setItem(historyKey, JSON.stringify(history.slice(0, 100))); } catch { setError('No se pudo guardar el historial local.'); } }, [history]);
  useEffect(() => { try { localStorage.setItem(PAYMENT_TEMPLATES_KEY, JSON.stringify(paymentTemplates.slice(0, 30))); } catch { /* Templates stay available in memory for this session. */ } }, [paymentTemplates]);
  useEffect(() => { try { localStorage.setItem(paymentPolicyKey, JSON.stringify(paymentPolicies)); } catch { /* Policy remains active for this page view. */ } }, [paymentPolicies]);
  useEffect(() => { if (!copied) return; const timeout = setTimeout(() => setCopied(''), 2500); return () => clearTimeout(timeout); }, [copied]);
  useEffect(() => { if (!incomingNotice) return; window.dispatchEvent(new CustomEvent('balsepay:system-notification', { detail: { title: 'Pago entrante detectado', detail: incomingNotice.text } })); }, [incomingNotice]);
  const saveReceipt = (receipt: TxReceipt) => setHistory(previous => [receipt, ...previous.filter(r => !(r.hash === receipt.hash && r.network === receipt.network))].slice(0, 100));
  async function connect() {
    setError(''); setStatus('loading'); setNetworkVerified(false); setBalances([]); setBalancesUpdatedAt(null);
    try { const wallet = await import('./lib/wallet'); const a = await wallet.connectWallet(); setAddress(a); setLastWallet(current => { const next = { address: a, nickname: current?.address === a ? current.nickname : '' }; saveLastWallet(localStorage, next); return next; }); await wallet.checkWallet(network, a); setNetworkVerified(true); setBalances(await wallet.getBalances(network, a)); setBalancesUpdatedAt(new Date()); setStatus('idle'); }
    catch (e) { setError(message(e)); setStatus('error'); }
  }
  async function refresh() {
    setError(''); setStatus('loading'); setNetworkVerified(false);
    try { const wallet = await import('./lib/wallet'); await wallet.checkWallet(network, address); setNetworkVerified(true); setBalances(await wallet.getBalances(network, address)); setBalancesUpdatedAt(new Date()); setStatus('idle'); }
    catch (e) { setBalances([]); setBalancesUpdatedAt(null); setError(message(e)); setStatus('error'); }
  }
  async function pay() {
    setError(''); setStatus('loading');
    try {
      if (!address) throw new Error('Conectá Freighter antes de enviar.');
      const recipients: SplitRecipient[] = rows.map(r => mode === 'amount' ? { destination: r.destination.trim(), amount: r.value.trim() } : { destination: r.destination.trim(), percentage: r.value.trim() });
      const resolved = resolveSplit(recipients, total.trim());
      if (paymentAsset.type === 'credit' && trustlineBlocked) throw new Error('Verificá las trustlines de todos los destinatarios en Testnet antes de continuar. Si Horizon indica que falta una o no puede consultarla, no se enviará el lote.');
      const resolvedDuplicates = findDuplicateDestinations(resolved.map(recipient => recipient.destination));
      const resolvedDuplicateSignature = JSON.stringify(resolvedDuplicates.map(group => [group.destination.toUpperCase(), group.rowNumbers]));
      if (resolvedDuplicates.length && duplicateAcknowledgedFor !== resolvedDuplicateSignature) throw new Error('Hay destinatarios repetidos. Revisá las filas marcadas y confirmá expresamente antes de continuar.');
      const selectedMemo = memoType === 'none' ? undefined : { type: memoType, value: memo };
      validateMemo(selectedMemo);
      const assetLabel = paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code;
      if (paymentAsset.type === 'credit' && (network !== 'testnet' || !balances.some(balance => balance.asset.type === 'credit' && balance.asset.code === paymentAsset.code && balance.asset.issuer === paymentAsset.issuer))) throw new Error(`Para pagar en ${paymentAsset.code} Testnet, conectá una wallet con la trustline exacta del emisor mostrado.`);
      const spentToday = dailyRecordedSpend(history, network, address, paymentAsset);
      const policyCheck = evaluatePaymentPolicy(resolved, paymentPolicy, spentToday);
      if (!policyCheck.allowed) throw new Error(`Política local bloqueó el pago:\n${policyCheck.violations.join('\n')}`);
      const summary = resolved.map(r => `${r.destination}: ${r.amount} ${assetLabel}`).join('\n');
      const mainnetRiskNotice = network === 'mainnet' ? '⚠ MAINNET: se moverán activos reales. Las transacciones confirmadas son irreversibles y BalsePay no puede garantizar recuperar fondos enviados a un destino incorrecto. Verificá red, activo, emisor y cada dirección en Freighter.\n\n' : '';
      const policySummary = `${describePaymentPolicy(paymentPolicy, assetLabel, spentToday)} Estas reglas son solo de este navegador, no límites on-chain. Freighter todavía requiere tu aprobación.`;
      const recommendedBaseFee = await fetchRecommendedOperationFee(network);
      const estimatedFee = formatEstimatedPaymentFee(recommendedBaseFee, resolved.length);
      setStatus('idle');
      if (!window.confirm(`${mainnetRiskNotice}Revisá el pago en ${network.toUpperCase()}:\n\nActivo: ${assetLabel}${paymentAsset.type === 'credit' ? ` clásico · emisor: ${paymentAsset.issuer}` : ''}\n${summary}\n\nMemo: ${selectedMemo ? `${selectedMemo.type}: ${selectedMemo.value}` : 'sin memo'}\n\n${policySummary}\n\nComisión estimada por Horizon (P70/base fee reciente): ${estimatedFee} XLM (${recommendedBaseFee} stroops × ${resolved.length} operaciones). La comisión final puede cambiar antes de inclusión; verificá el total mostrado en Freighter. ¿Continuar?`)) return;
      const { submitSplit } = await import('./lib/splitPayment');
      await submitSplit({ network, source: address, asset: paymentAsset, recipients, totalAmount: mode === 'percentage' ? total.trim() : undefined, memo: selectedMemo, recommendedBaseFee }, setStatus, saveReceipt);
      try { setBalances(await (await import('./lib/wallet')).getBalances(network, address)); setBalancesUpdatedAt(new Date()); } catch { /* A confirmed receipt remains valid if the balance refresh fails. */ }
    } catch (e) { setError(message(e)); setStatus('error'); }
  }
  function makeInvoice() {
    setError(''); setInvoiceLink('');
    try {
      if (paymentAsset.type === 'credit' && network !== 'testnet') throw new Error('Los activos emitidos están habilitados aquí solo en Testnet.');
      const invoice: InvoiceData = { network, destination: address, asset: paymentAsset, amount: invoiceAmount.trim() || undefined, description: description.trim() || undefined };
      setInvoiceLink(createInvoiceLink(invoice, window.location.href));
    } catch (e) { setError(message(e)); }
  }
  function applySharedProposal(input: PaymentProposal) {
    try {
      const proposal = validatePaymentProposal(input);
      if (proposal.asset.type === 'credit' && proposal.network !== 'testnet') throw new Error('Activos emitidos solo se pueden preparar en Testnet.');
      if (rows.some(row => row.destination.trim() || row.value.trim()) && !window.confirm('¿Reemplazar el borrador actual con la propuesta firmada? Vas a revisar todos los datos antes de aprobar en Freighter.')) return;
      const draft = proposalToPaymentDraft(proposal);
      setNetwork(draft.network); setPaymentAsset(draft.asset); setMode(draft.mode); setTotal(draft.total);
      setRows(draft.rows); setMemoType(draft.memoType); setMemo(draft.memo);
      setDuplicateAcknowledgedFor(''); setInvoiceLink(''); setError(''); setStatus('review'); setActivePage('home');
      window.setTimeout(() => document.getElementById('pagar')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo cargar la propuesta.'); }
  }
  function applyAssistantDraft(draft: AssistantDraft) {
    let asset: StellarAsset;
    if (draft.asset === 'EURC') {
      if (!TESTNET_EURC) throw new Error('EURC Testnet no tiene emisor configurado; no se cargó el borrador.');
      asset = TESTNET_EURC;
    } else asset = draft.asset === 'USDC' ? TESTNET_USDC : { type: 'native' };
    if (asset.type === 'credit' && network !== 'testnet') throw new Error(`${draft.asset} no está habilitado en esta red; no se cargó el borrador.`);
    const split = splitDraft(draft);
    setPaymentAsset(asset); setMode('percentage'); setTotal(split.total); setRows(split.recipients.map(row => ({ destination: row.destination, value: row.percentage }))); setInvoiceLink(''); setActivePage('home');
    window.setTimeout(() => document.getElementById('pagar')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0);
  }
  function handleAgentAction(action: AgentAction) {
    if (action.type === 'FILL_PAYMENT') {
      if (action.payload.asset === 'USDC' && network !== 'testnet') { setNetwork('testnet'); }
      setPaymentAsset(action.payload.asset === 'USDC' ? TESTNET_USDC : { type: 'native' });
      setRows([{ destination: action.payload.destination, value: String(action.payload.amount) }]); setMode('amount'); setTotal(''); setInvoiceLink(''); setError(''); setActivePage('home');
      window.setTimeout(() => document.getElementById('pagar')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0);
      return;
    }
    if (action.type === 'SELECT_COIN') {
      const url = new URL(window.location.href); url.searchParams.set('coin', action.payload); window.history.replaceState({}, '', url);
      setActivePage('market'); window.scrollTo({ top: 0, behavior: 'smooth' }); return;
    }
    if (network !== 'testnet') { setError('Friendbot solo funciona en Stellar Testnet.'); return; }
    if (!address) { setError('Conectá Freighter en Testnet y volvé a abrir Friendbot.'); return; }
    window.open(`https://friendbot.stellar.org/?addr=${encodeURIComponent(address)}`, '_blank', 'noopener,noreferrer');
  }
  function selectPayAsset(code: string) {
    const next = code === 'USDC' ? TESTNET_USDC : code === 'EURC' && TESTNET_EURC ? TESTNET_EURC : { type: 'native' as const };
    if (next.type === 'credit' && network !== 'testnet') { setError('Los activos emitidos solo están habilitados aquí en Testnet.'); return; }
    setPaymentAsset(next); setInvoiceLink(''); setError('');
  }
  function saveCurrentTemplate() {
    try {
      const template = makePaymentTemplate({ name: templateName, network, asset: paymentAsset, mode, total: total.trim(), rows, memoType, memo: memo.trim() });
      setPaymentTemplates(current => [template, ...current.filter(item => item.name.toLowerCase() !== template.name.toLowerCase())].slice(0, 30));
      setTemplateName(''); setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo guardar la plantilla.'); }
  }
  function applySavedTemplate(template: PaymentTemplate) {
    if (template.network !== network) { setError(`Esta plantilla es de ${template.network.toUpperCase()}. Cambiá la red de la app y la wallet por separado antes de cargarla.`); return; }
    if (rows.some(row => row.destination.trim() || row.value.trim()) && !window.confirm('¿Reemplazar el borrador actual por esta plantilla? Todavía tendrás que revisar todos los datos y firmar desde Freighter.')) return;
    setPaymentAsset(template.asset); setMode(template.mode); setTotal(template.total); setRows(template.rows.map(row => ({ ...row })));
    setMemoType(template.memoType); setMemo(template.memo); setDuplicateAcknowledgedFor(''); setInvoiceLink(''); setError('');
  }
  function applyFiatToSplit(amount: string) {
    try {
      const units = parseAmount(amount); const count = BigInt(rows.length); const base = 1_000_000_000n / count; const remainder = 1_000_000_000n % count;
      setMode('percentage'); setTotal(amount); setRows(current => current.map((row, index) => ({ ...row, value: formatAmount(base + (BigInt(index) < remainder ? 1n : 0n)) })));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo aplicar la conversión.'); }
  }
  function applyQuickFill() {
    setPaymentImportNotice(''); setError('');
    try {
      const parsed = parseQuickFill(quickFillText);
      if (rows.some(row => row.destination.trim() || row.value.trim()) && !window.confirm('¿Reemplazar las filas actuales? Vas a revisar el lote y firmar manualmente con Freighter.')) return;
      setRows(parsed.rows.map(row => ({ destination: row.destination, value: row.amount })));
      setMode('amount'); setTotal(''); setDuplicateAcknowledgedFor('');
      setPaymentImportNotice(`${parsed.rows.length} destinatarios cargados como borrador. Revisá duplicados, límites, trustlines y cada monto antes de firmar.${parsed.descriptions.length ? ' Las notas/descripciones quedaron fuera de la transacción; ingresá un memo manualmente solo si corresponde.' : ''}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo interpretar el texto.'); }
  }
  function applyPaymentRows(source: string) {
    setPaymentImportNotice(''); setError('');
    try {
      const recipients = parsePaymentCsv(source, 100);
      setRows(recipients.map(({ destination, amount }) => ({ destination, value: amount })));
      setMode('amount'); setTotal(''); setInvoiceLink('');
      setPaymentImportNotice(`${recipients.length} destinatarios validados. Revisá red, activo, direcciones y montos antes de firmar.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo importar la lista.'); }
  }
  async function importPaymentCsv(file?: File) {
    if (!file) return;
    try { applyPaymentRows(await file.text()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo leer el archivo.'); }
  }
  async function copy(text: string, key: string) { try { await navigator.clipboard.writeText(text); setCopied(key); } catch { setError('No se pudo copiar automáticamente. Seleccioná el texto y copialo manualmente.'); } }
  const disconnect = () => { setLastWallet(null); clearLastWallet(localStorage); setAddress(''); setBalances([]); setBalancesUpdatedAt(null); setIncomingNotice(null); setInvoiceLink(''); setNetworkVerified(false); setError(''); setStatus('idle'); };
  const primaryWorkspace: MainWorkspace | null = activePage === 'home' || activePage === 'community' || activePage === 'developer' ? activePage : null;
  const pageTitle = activePage === 'community' ? 'Comunidad' : activePage === 'developer' ? 'Developer Hub' : activePage === 'home' ? 'Pagos' : activePage === 'account' ? 'Cuenta' : activePage === 'market' ? 'Mercado' : activePage === 'vault' ? 'Bóveda' : activePage === 'card' ? 'Tarjeta virtual' : activePage === 'docs' ? 'Documentación' : 'Minijuegos';
  return <div className={`app-shell${appBooting ? ' app-booting' : ''}`}>
    <div className="glass-aurora glass-aurora-app" aria-hidden="true"><span/><span/><span/></div>
    <aside className="sidebar">
      <a className="brand" href="#landing-inicio" onClick={onExit} aria-label="BalsePay presentación"><span className="brand-mark"><img src={balsepayLogo} alt=""/></span><span>balse<span>pay</span><small>PROTOCOL</small></span></a>
      <div className="sidebar-label">TU ESPACIO</div>
      <WorkspaceDock active={primaryWorkspace} onNavigate={setActivePage}/>
      <details className="sidebar-more"><summary>Más herramientas <ChevronDown size={14}/></summary><nav className="sidebar-nav" aria-label="Más herramientas">
        <a className={activePage === 'account' ? 'nav-active' : ''} href="#cuenta" onClick={event => { event.preventDefault(); setActivePage('account'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Wallet size={17}/> Cuenta</a>
        <a className={activePage === 'market' ? 'nav-active' : ''} href="#market-stats" onClick={event => { event.preventDefault(); setActivePage('market'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><TrendingUp size={17}/> Mercado</a>
        <a className={activePage === 'vault' ? 'nav-active' : ''} href="#vault-dashboard" onClick={event => { event.preventDefault(); setActivePage('vault'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><LockKeyhole size={17}/> Bóveda</a>
        <a className={activePage === 'card' ? 'nav-active' : ''} href="#tarjeta-virtual" onClick={event => { event.preventDefault(); setActivePage('card'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><CreditCard size={17}/> Tarjeta virtual</a>
        <a className={activePage === 'games' ? 'nav-active' : ''} href="#juegos" onClick={event => { event.preventDefault(); setActivePage('games'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Gamepad2 size={17}/> Minijuegos</a>
        <button type="button" onClick={() => { setActivePage('docs'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><BookOpen size={17}/> Documentación</button>
      </nav></details>
      <div className="side-bottom"><button className={`side-docs ${activePage === 'docs' ? 'is-active' : ''}`} type="button" onClick={() => { setActivePage('docs'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} aria-label="Abrir documentación de BalsePay"><span className="side-docs-icon"><BookOpen size={17}/></span><span className="side-docs-copy"><strong>Documentación</strong><small>Guías, pagos y seguridad</small></span><ArrowUpRight size={15}/></button><div className="side-note"><span className="side-note-icon"><Sparkles size={17}/></span><strong>Simple por diseño.</strong><p>Pagos en Stellar, sin vueltas y en un solo lugar.</p><a href="https://stellar.org" target="_blank" rel="noreferrer">Conocé Stellar <ArrowUpRight size={14}/></a></div><div className="powered"><span className="powered-mark">✳</span> Built on <strong>Stellar</strong></div></div>
    </aside>
    <div className="app-main" id="inicio">
      <header className="topbar"><div className="top-title"><button className="mobile-brand" onClick={onExit} aria-label="Volver a la presentación" title="Volver a la presentación"><img src={balsepayLogo} alt=""/></button><span>Workspace <span className="top-separator">/</span> <strong>{pageTitle}</strong></span></div><div className="top-actions"><span className="top-telemetry"><span className={`network-dot ${network}`}/><strong>Stellar {network === 'testnet' ? 'Testnet' : 'Mainnet'}</strong><small>{communitySyncedAt ? `Feed · ${communitySyncedAt.toLocaleTimeString('es-AR', {hour:'2-digit',minute:'2-digit'})}` : 'Feed · cada 8 s'}</small></span><ThemeToggle theme={theme} onToggle={onToggleTheme}/><label className="network-select"><span className={`network-dot ${network}`}/><span className="sr-only">Seleccionar red</span><select value={network} disabled={busy} onChange={e => { const nextNetwork = e.target.value as Network; setNetwork(nextNetwork); if (nextNetwork === 'mainnet') setPaymentAsset({ type: 'native' }); setBalances([]); setBalancesUpdatedAt(null); setIncomingNotice(null); setNetworkVerified(false); setInvoiceLink(''); }}><option value="testnet">Testnet</option><option value="mainnet">Mainnet</option></select><ChevronDown size={14}/></label>{network === 'testnet' && <button className="wallet-button testnet-faucet" type="button" onClick={() => handleAgentAction({ type: 'OPEN_FAUCET' })} title="Solicitar XLM de prueba en Friendbot. USDC de prueba requiere una trustline y un emisor Testnet." aria-label="Solicitar XLM de prueba en Friendbot"><Droplets size={16}/><span>Faucet XLM</span></button>}{address ? <button className="wallet-button connected" onClick={() => void copy(address, 'address')} title={address}>{copied === 'address' ? <Check size={16}/> : <Wallet size={16}/>}<span>{copied === 'address' ? 'Copiada' : `${shortAddress(address)}${nativeBalance ? ` · ${nativeBalance.balance.replace(/\.0+$/, '')} XLM` : ''}`}</span></button> : <button className="wallet-button" disabled={busy} onClick={() => void connect()}><Wallet size={16}/><span>Conectar wallet</span></button>}</div></header>
      <WorkspaceTabs active={primaryWorkspace} onNavigate={setActivePage}/>

      {activePage === 'home' && <div className="mobile-action-bar" aria-label="Acciones rápidas"><a href="#pagar"><Send size={16}/> Enviar XLM</a><a href="#cobrar"><QrCode size={16}/> Cobrar QR</a></div>}
      <main key={activePage} className={`content workspace-page-transition ${activePage === 'market' ? 'market-page-content' : ''} ${activePage === 'vault' ? 'vault-page-content' : activePage === 'docs' ? 'docs-page-content' : ''}`} id="contenido-principal">
        {incomingNotice && <div className="alert notice" role="status"><Activity size={18}/><span>{incomingNotice.text} Detectado en el stream de Horizon. <a href={transactionUrl(network, incomingNotice.hash)} target="_blank" rel="noreferrer">Ver hash en explorador</a>; confirmá detalles antes de considerar liquidado el pago.</span><button className="icon-button" aria-label="Cerrar aviso de pago recibido" onClick={() => setIncomingNotice(null)}><X size={16}/></button></div>}
        {activePage === 'home' && <div className="alert warning network-limits"><span><strong>{network === 'testnet' ? 'Testnet: ' : 'Red seleccionada: '}</strong>{network === 'testnet' ? 'XLM de prueba puede solicitarse a Friendbot, sujeto a disponibilidad y límites del servicio; la red puede tener latencia o reinicios y sus fondos no tienen valor real.' : 'Mainnet usa activos reales; revisá cada operación antes de firmar.'} La bóveda Soroban es experimental; los pagos comunes no implican uso de ese contrato.</span></div>}
        {!address && lastWallet && <div className="alert notice last-wallet"><span>Última cuenta usada: {shortAddress(lastWallet.address)}{lastWallet.nickname ? ` / @${lastWallet.nickname}` : ''} — Haz clic para reconectar Freighter.</span><button type="button" onClick={() => void connect()}>Reconectar</button><button type="button" onClick={() => { setLastWallet(null); clearLastWallet(localStorage); }}>Cerrar sesión</button></div>}
        {activePage === 'community' ? <section className="community-workspace"><div className="welcome"><div><div className="eyebrow"><span/> SALA DE COORDINACIÓN</div><h1>Comunidad<span>.</span></h1><p>Coordiná pagos con propuestas firmadas por wallets Stellar.</p></div></div><CommunityPanel address={address} network={network} onLoadProposal={applySharedProposal} onFeedSync={setCommunitySyncedAt} onNickname={nickname => { if (!address) return; const next = { address, nickname }; setLastWallet(next); saveLastWallet(localStorage, next); }}/></section> : activePage === 'developer' ? <section className="developer-workspace"><div className="welcome"><div><div className="eyebrow"><span/> TRANSPARENCIA TÉCNICA</div><h1>Developer Hub<span>.</span></h1><p>Estado de red, contrato experimental, firmas y recursos de diagnóstico.</p></div></div><OnChainEvidence/><div className="alert warning network-limits"><span><strong>{network === 'testnet' ? 'Stellar Testnet: ' : 'Mainnet seleccionada: '}</strong>{network === 'testnet' ? 'Red de pruebas; sus activos no tienen valor real. Friendbot solo entrega XLM de prueba, sujeto a límites y disponibilidad; la red puede tener latencia o reinicios.' : 'Red principal; las operaciones usan activos reales. Revisá cada operación antes de firmar.'}</span></div><section className="developer-contract-summary"><div><span className="eyebrow">SOROBAN VAULT · EXPERIMENTAL</span><h2>Estado del contrato</h2><p>El despliegue Testnet y su Contract ID están enlazados en la evidencia pública. Este build puede requerir configurar la variable pública para invocar el Vault; el despliegue no prueba el flujo funcional ni una auditoría.</p></div>{/^C[A-Z2-7]{55}$/.test((import.meta.env.VITE_SOROBAN_CONTRACT_ID ?? import.meta.env.VITE_BALSEPAY_VAULT_TESTNET_ID ?? '').trim()) ? <a href={`${NETWORKS.testnet.explorer}/contract/${(import.meta.env.VITE_SOROBAN_CONTRACT_ID ?? import.meta.env.VITE_BALSEPAY_VAULT_TESTNET_ID ?? '').trim()}`} target="_blank" rel="noreferrer">Ver ID configurado en Stellar Expert <ExternalLink size={15}/></a> : <span className="developer-unconfigured">Esta build no tiene Contract ID configurado; consultar el ID verificado en la evidencia pública</span>}</section><section className="developer-links"><strong>Firmas y recursos</strong><span>La comunidad verifica mensajes con SEP-53; cada propuesta se carga como borrador que requiere revisión.</span><div><a href="https://github.com/ACTECNICAL66/BalsePay-Protocol" target="_blank" rel="noreferrer">Repositorio <ExternalLink size={14}/></a><a href="https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0053.md" target="_blank" rel="noreferrer">SEP-53 <ExternalLink size={14}/></a><a href="https://github.com/ACTECNICAL66/BalsePay-Protocol/blob/main/docs/DEPLOYMENT_TXS.md" target="_blank" rel="noreferrer">Evidencia y límites <ExternalLink size={14}/></a></div></section><DeveloperHub network={network} address={address} networkVerified={networkVerified}/></section> : activePage === 'account' ? <AccountPortfolio address={address} network={network} balances={balances} marketAssets={marketAssets} busy={busy} refreshedAt={balancesUpdatedAt} onRefresh={() => { if (address) void import('./lib/wallet').then(({ getBalances }) => getBalances(network, address)).then(nextBalances => { setBalances(nextBalances); setBalancesUpdatedAt(new Date()); }).catch(e => setError(message(e))); }} onSend={asset => { if (asset.type === 'credit' && network !== 'testnet') { setError('Los activos emitidos solo se pueden preparar en Testnet.'); return; } setPaymentAsset(asset); setActivePage('home'); window.setTimeout(() => document.getElementById('pagar')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0); }} onExchange={() => setActivePage('market')}/> : activePage === 'games' ? <GamesHub/> : activePage === 'market' ? <MarketStats network={network} onBack={() => setActivePage('home')} onVault={() => setActivePage('vault')} onReceipt={saveReceipt} onCoinsLoaded={keepMarketAssets} onPaymentAction={(action, asset) => { if (asset.type === 'credit' && network !== 'testnet') { setError('El activo emitido está disponible solo en Testnet.'); return; } setPaymentAsset(asset); setInvoiceLink(''); setActivePage('home'); window.setTimeout(() => document.getElementById(action === 'pay' ? 'pagar' : 'cobrar')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0); }}/> : activePage === 'vault' ? <VaultDashboard address={address} network={network} xlmBalance={nativeBalance?.balance} onReceipt={saveReceipt}/> : activePage === 'card' ? <VirtualCard/> : activePage === 'docs' ? <ProtocolDocs/> : <>

        <FirstUseGuide network={network} address={address} onConnect={() => void connect()} onFundTestnet={() => handleAgentAction({ type: 'OPEN_FAUCET' })}/>
        <div className="welcome"><div><div className="eyebrow"><span/> TU PANEL DE PAGOS</div><h1>Tu dinero, en movimiento<span>.</span></h1><p>Enviá, dividí y cobrá sin complicaciones.</p></div><div className="welcome-tag"><ShieldCheck size={16}/> Diseñado para Stellar</div></div>
        <QuickLaunch onAction={action => { if (action === 'account') { setActivePage('account'); window.scrollTo({ top: 0, behavior: 'smooth' }); } else { document.getElementById(action === 'pay' ? 'pagar' : action === 'request' ? 'cobrar' : 'actividad')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }}/>
        {network === 'mainnet' && <div className="alert warning" role="alert"><ShieldCheck size={19}/><span><strong>Estás en Mainnet.</strong> Las operaciones usan activos reales. Revisá cada detalle antes de firmar.</span></div>}
        <PaymentStepper status={status} network={network} hash={status === 'success' ? visibleHistory[0]?.hash : undefined}/>
        {error && <div className="alert error" role="alert"><CircleHelp size={19}/><span>{error}</span><button className="icon-button" aria-label="Cerrar error" onClick={() => setError('')}><X size={17}/></button></div>}
        {invoiceNotice && <div className="alert notice"><Link2 size={19}/><span>{invoiceNotice}</span><button className="icon-button" aria-label="Cerrar aviso" onClick={() => setInvoiceNotice('')}><X size={17}/></button></div>}
        <section className="glass-command" aria-label="Accesos rápidos y estado">
          <div className="glass-command-copy"><span className="glass-command-icon"><Sparkles size={19}/></span><div><strong>Tu espacio, a un toque</strong><span>Elegí tu próximo movimiento</span></div></div>
          <div className="glass-command-actions"><a href="#pagar"><ArrowUpRight size={16}/> Enviar <ArrowRight size={14}/></a><a href="#cobrar"><QrCode size={16}/> Cobrar <ArrowRight size={14}/></a></div>
          <div className="glass-command-status"><span className={`network-dot ${network}`}/><span>{network === 'testnet' ? 'Testnet seleccionada' : 'Mainnet seleccionada'}<small>{address ? networkVerified ? 'Red de Freighter verificada' : 'Revisá la red de Freighter' : 'Billetera sin conectar'}</small></span></div>
        </section>
        <div className="overview-grid">
          <section className="balance-card" aria-labelledby="balance-title"><div className="balance-card-top"><div><span className="balance-caption" id="balance-title">TU BILLETERA</span><div className="balance-title">Balance en XLM <CircleHelp size={15} aria-label="El balance incluye reserva y obligaciones; puede diferir del saldo utilizable."/></div></div><span className="balance-icon"><Wallet size={21}/></span></div><div className="balance-display"><div className="balance-amount">{nativeBalance ? balanceHidden ? '••••••' : nativeBalance.balance.replace(/\.0+$/, '') : '—'} <span>XLM</span></div><button className="balance-visibility" type="button" onClick={() => setBalanceHidden(hidden => !hidden)} disabled={!nativeBalance} aria-label={balanceHidden ? 'Mostrar saldo' : 'Ocultar saldo'} aria-pressed={balanceHidden} title={balanceHidden ? 'Mostrar saldo' : 'Ocultar saldo'}>{balanceHidden ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div><div className="balance-foot"><span><span className="pulse-dot"/> {address ? (networkVerified ? `${network === 'testnet' ? 'Testnet' : 'Mainnet'} verificada` : 'Verificá la red de Freighter') : 'Conectá tu wallet para ver tu saldo'}</span>{address && <button className="balance-refresh" disabled={busy} onClick={() => void refresh()} aria-label="Actualizar balance y verificar red"><RefreshCw size={16}/></button>}</div><div className="balance-orbit orbit-one"/><div className="balance-orbit orbit-two"/></section>
          <section className="wallet-card"><div className="wallet-card-heading"><span className="soft-icon"><Fingerprint size={21}/></span><span className={`connection-pill ${address && networkVerified ? 'is-connected' : ''}`}><span/> {address && networkVerified ? 'Conectada' : address ? 'Verificar red' : 'Sin conectar'}</span></div><h2>{address ? 'Tu cuenta Stellar' : 'Tu wallet, tu control.'}</h2><p>{address ? networkVerified ? 'Red verificada en Freighter.' : 'Verificá que la red de Freighter coincida con la seleccionada.' : 'Conectá Freighter para comenzar a operar con XLM.'}</p>{address ? <div className="wallet-address"><span title={address}>{shortAddress(address)}</span><button className="icon-button" onClick={() => void copy(address, 'address')} aria-label="Copiar dirección">{copied === 'address' ? <Check size={16}/> : <Copy size={16}/>}</button><button className="icon-button logout-button" onClick={disconnect} disabled={busy} aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={16}/><span>Cerrar sesión</span></button></div> : <button className="text-action" disabled={busy} onClick={() => void connect()}>Conectar Freighter <ArrowRight size={16}/></button>}</section>
          <section className="tip-card"><span className="tip-icon"><Sparkles size={18}/></span><div><span className="tip-label">PENSADO PARA VOS</span><h2>Menos pasos.<br/>Más posibilidades.</h2><p>Una forma más simple de pagar en la red Stellar.</p></div><span className="tip-spark">✳</span></section>
        </div>
        {balances.some(b => b.asset.type === 'credit') && <details className="asset-details"><summary>Otros activos en tu billetera</summary><ul>{balances.filter(b => b.asset.type === 'credit').map(b => b.asset.type === 'credit' && <li key={`${b.asset.code}:${b.asset.issuer}`}><strong>{b.balance} {b.asset.code}</strong><span title={b.asset.issuer}>Emisor: {shortAddress(b.asset.issuer)}</span></li>)}</ul></details>}
        <div className="section-heading"><div><div className="eyebrow muted">TODO EN UN SOLO LUGAR</div><h2>¿Qué querés hacer hoy?</h2><p>Elegí cómo querés mover tu dinero.</p></div><span className="secure-note"><ShieldCheck size={16}/> Revisá antes de firmar</span></div>
        <div className="terminal-grid">
          <section className="terminal-market liquid-glass-panel" aria-label="Mercado en vivo de Stellar"><header className="terminal-card-header"><div><span className="terminal-overline">TERMINAL SPOT · REFERENCIA</span><h2>Mercado XLM/USDT</h2></div><button type="button" onClick={() => { setActivePage('market'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Selector de activos <ArrowUpRight size={14}/></button></header><Suspense fallback={<div className="terminal-chart-loading" role="status">Cargando gráfico…</div>}><LiveCandleChart symbol="XLM" theme={theme}/></Suspense></section>
          <div className="terminal-action-column"><div className="terminal-action-heading"><span>OPERAR</span><span className="terminal-network-chip"><i className={`network-dot ${network}`}/>{network === 'testnet' ? 'TESTNET' : 'MAINNET'}</span></div>
          <div className="actions-grid">
          <section className="panel pay-panel" id="pagar"><div className="panel-header"><div className="panel-title-wrap"><span className="panel-icon green"><ArrowUpRight size={21}/></span><div><h3>Pago al Toque</h3><p>Un pago, todas las personas.</p></div></div><span className="panel-badge">ENVIAR</span></div><div className="panel-divider"/>
            <fieldset disabled={busy}><div className="field-heading"><strong>¿Cómo querés dividir?</strong><span>Hasta 100 destinos</span></div><div className="segmented" role="group" aria-label="Modo de división"><button type="button" aria-pressed={mode === 'amount'} className={mode === 'amount' ? 'selected' : ''} onClick={() => setMode('amount')}>Monto exacto</button><button type="button" aria-pressed={mode === 'percentage'} className={mode === 'percentage' ? 'selected' : ''} onClick={() => setMode('percentage')}>Por porcentaje</button></div>
              <label className="field-label">Activo<select value={paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code} onChange={e => selectPayAsset(e.target.value)}><option value="XLM">XLM · Nativo</option><option value="USDC" disabled={network !== 'testnet'}>USDC · Testnet</option>{TESTNET_EURC && <option value="EURC" disabled={network !== 'testnet'}>EURC · Testnet · emisor no verificado</option>}</select></label>{paymentAsset.type === 'credit' && <p className="asset-network-note">{paymentAsset.code} clásico · Testnet · emisor: <code>{paymentAsset.issuer}</code> · verificá el emisor y la trustline antes de firmar{paymentAsset.code === 'EURC' ? ' · no verificado por BalsePay' : ''}.</p>}{paymentAsset.type === 'native' && <FiatXlmConverter onApply={applyFiatToSplit} label="Aplicar como total y dividir en partes iguales"/>}{mode === 'percentage' && <label className="field-label">Monto total <div className="input-suffix"><input value={total} onChange={e => setTotal(e.target.value)} inputMode="decimal" placeholder="0.00"/><span>{paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code}</span></div></label>}
              <div className="payment-csv-row"><label className="payment-csv-import"><Upload size={15}/><span>Importar destinatarios CSV/Excel</span><input type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" aria-label="Importar destinatarios desde CSV o TSV" onChange={event => { void importPaymentCsv(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }}/></label><small>CSV/TSV · hasta 100 filas</small></div><details className="payment-paste-import"><summary>Pegar lista de pagos</summary><p>Una dirección y monto por línea, separados por coma, punto y coma o tabulador. También acepta encabezado destination,amount.</p><textarea value={pastedPaymentRows} onChange={event => setPastedPaymentRows(event.target.value)} rows={4} placeholder={'GDESTINO...,12.50\\nGDESTINO...,3.25'} aria-label="Pegar destinatarios y montos"/><button type="button" className="secondary-button" disabled={!pastedPaymentRows.trim()} onClick={() => applyPaymentRows(pastedPaymentRows)}>Validar y cargar lista</button></details>{paymentImportNotice && <p className="payment-csv-notice" role="status">{paymentImportNotice}</p>}
              <details className="payment-templates"><summary><Bookmark size={15}/> Plantillas guardadas en este navegador <span>{paymentTemplates.length}</span></summary><p>Solo guarda borradores en este dispositivo; cargar una plantilla no conecta la wallet, no firma y no envía.</p><div className="template-save-row"><input value={templateName} onChange={event => setTemplateName(event.target.value)} maxLength={60} placeholder="Nombre, por ejemplo: Equipo semanal" aria-label="Nombre de plantilla de pagos"/><button type="button" disabled={!paymentPreview || !templateName.trim()} onClick={saveCurrentTemplate}>Guardar lote actual</button></div>{paymentTemplates.length > 0 && <ul>{paymentTemplates.map(template => <li key={template.id}><span><strong>{template.name}</strong><small>{template.network.toUpperCase()} · {template.rows.length} destinos · {template.asset.type === 'native' ? 'XLM' : template.asset.code}</small></span><button type="button" disabled={template.network !== network} title={template.network !== network ? `Plantilla para ${template.network}` : 'Cargar borrador'} onClick={() => applySavedTemplate(template)}>Cargar</button><button type="button" aria-label={`Eliminar plantilla ${template.name}`} onClick={() => setPaymentTemplates(current => current.filter(item => item.id !== template.id))}>Eliminar</button></li>)}</ul>}</details>
              <div className="quick-fill"><label className="field-label" htmlFor="ai-quick-fill">Pegar instrucción o lista inteligente<textarea id="ai-quick-fill" rows={3} value={quickFillText} onChange={event => setQuickFillText(event.target.value)} placeholder={'G... 15 XLM para diseño\\nG... 20 USDC'} aria-describedby="quick-fill-help"/></label><small id="quick-fill-help">Un pago por línea con dirección G… y monto; no envía ni firma. Después se ejecutan los guardrails habituales.</small><button type="button" className="secondary-button" onClick={applyQuickFill}>Convertir a borrador de lote</button></div>
              <div className="recipient-list">{rows.map((row, i) => <div className="recipient-group" key={i}><div className="field-heading"><label htmlFor={`destination-${i}`}>Destinatario {rows.length > 1 ? i + 1 : ''}</label>{rows.length > 1 && <button className="remove-recipient" onClick={() => setRows(rows.filter((_, j) => i !== j))} aria-label={`Quitar destinatario ${i + 1}`}><Trash2 size={14}/> Quitar</button>}</div><div className="recipient-inputs"><input id={`destination-${i}`} value={row.destination} onChange={e => setRows(rows.map((r, j) => j === i ? { ...r, destination: e.target.value } : r))} placeholder="Dirección Stellar (G...)" autoComplete="off"/><div className="input-suffix"><input aria-label={`${mode === 'amount' ? `Monto ${paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code}` : 'Porcentaje'} destinatario ${i + 1}`} value={row.value} inputMode="decimal" onChange={e => setRows(rows.map((r, j) => j === i ? { ...r, value: e.target.value } : r))} placeholder="0.00"/><span>{mode === 'amount' ? (paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code) : '%'}</span></div></div></div>)}</div>
              <div className="trustline-preflight"><button type="button" className="secondary-button" disabled={trustlineLoading || !paymentPreview || (paymentAsset.type === 'credit' && network !== 'testnet')} onClick={() => void runBatchPreflight()}>{trustlineLoading ? <LoaderCircle size={15} className="spin"/> : <ShieldCheck size={15}/>} {trustlineLoading ? 'Revisando lote…' : 'Revisar preparación del lote'}</button><p>Consulta trustlines exactas y fee reciente de Horizon. Es solo lectura: no simula inclusión, no abre la wallet ni reserva fondos. La validación de políticas y duplicados es local.</p>{currentTrustlineResults && <><p role="status">Preflight: {currentTrustlineResults.every(result => result.status === 'ready' || result.status === 'not_required') && policyReview?.allowed && duplicateAcknowledged ? 'listo para revisar en la wallet' : 'requiere atención antes de firmar'} · tarifa consultada {currentBatchPreflight?.baseFeeStroops} stroops/operación · {currentBatchPreflight?.checkedAt.toISOString()}</p><ul>{currentTrustlineResults.map((result, index) => <li key={`${result.address}-${index}`}><code>{shortAddress(result.address)}</code> — {result.status === 'ready' ? 'trustline activa' : result.status === 'missing' ? 'falta la trustline exacta' : result.status === 'account_not_found' ? 'cuenta no encontrada en Testnet' : result.status === 'not_required' ? 'activo nativo; no requiere trustline' : 'no se pudo comprobar; reintentá'}</li>)}</ul><button type="button" className="secondary-button" onClick={exportBatchPreflight}>Descargar manifiesto JSON de preflight</button></>}</div>
              {duplicateDestinations.length > 0 && <div className="duplicate-warning" role="alert"><strong>Revisá destinatarios repetidos</strong><p>{duplicateDestinations.map(group => `Filas ${group.rowNumbers.join(', ')}`).join(' · ')} apuntan a la misma cuenta. BalsePay no combina ni elimina pagos; confirmá que sean intencionales.</p><label><input type="checkbox" checked={duplicateAcknowledged} onChange={event => setDuplicateAcknowledgedFor(event.currentTarget.checked ? duplicateSignature : '')}/> Revisé las filas repetidas y quiero continuar</label></div>}
              <button className="add-recipient" disabled={rows.length >= 100} onClick={() => setRows([...rows, emptyRow()])}><Plus size={15}/> Agregar destinatario</button>
              <div className="memo-fields"><label className="field-label">Memo <span className="optional">Opcional</span><select value={memoType} onChange={e => setMemoType(e.target.value as typeof memoType)}><option value="none">Sin memo</option><option value="text">Texto</option><option value="id">ID</option></select></label>{memoType !== 'none' && <label className="field-label">Valor del memo<input value={memo} onChange={e => setMemo(e.target.value)} placeholder={memoType === 'text' ? 'Hasta 28 bytes' : 'Número de ID'}/></label>}</div>
              <details className="payment-policy"><summary><ShieldCheck size={15}/> Reglas de pago y presupuesto</summary><p>Estas reglas locales aplican a Pago al Toque (incluidos borradores del asistente) antes de Freighter. Topes solo consideran importes, no la comisión. Se guardan por red y activo en este navegador; son editables, locales y no están impuestos por Stellar ni por un contrato.</p><div className="payment-policy-grid"><label>Máximo por lote ({paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code})<input inputMode="decimal" value={paymentPolicy.maxBatchAmount} placeholder="Sin límite" onChange={event => updatePaymentPolicy({ maxBatchAmount: event.target.value })}/></label><label>Máximo por destinatario ({paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code})<input inputMode="decimal" value={paymentPolicy.maxRecipientAmount} placeholder="Sin límite" onChange={event => updatePaymentPolicy({ maxRecipientAmount: event.target.value })}/></label><label>Límite diario ({paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code})<input inputMode="decimal" value={paymentPolicy.dailyLimit} placeholder="Sin límite" onChange={event => updatePaymentPolicy({ dailyLimit: event.target.value })}/></label><label className="payment-policy-allowlist">Destinos permitidos <small>Uno por línea; vacío permite cualquier cuenta</small><textarea rows={3} value={paymentPolicy.allowedDestinations} onChange={event => updatePaymentPolicy({ allowedDestinations: event.target.value })} placeholder="G..."/></label></div><small className="payment-policy-spend">Gasto diario registrado en este dispositivo: {policyReview?.spentToday ?? (address ? dailyRecordedSpend(history, network, address, paymentAsset) : '0.0000000')} {paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code}</small>{policyReview && (policyReview.allowed ? <p className="payment-policy-result ok" role="status">{paymentPolicyConfigured ? '✓ El lote cumple las reglas locales configuradas.' : 'Sin reglas configuradas; el borrador está validado.'}</p> : <ul className="payment-policy-result blocked" role="alert">{policyReview.violations.map((violation, index) => <li key={index}>{violation}</li>)}</ul>)}</details>
              <div className={`payment-preview ${paymentPreview ? 'is-ready' : ''}`} aria-live="polite">
                <div><span className="payment-preview-label">RESUMEN DEL PAGO</span><strong>{paymentPreview ? `${paymentPreview.total} ${paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code}` : 'Completá los datos'}</strong><small>{paymentPreview ? `${paymentPreview.recipientCount} ${paymentPreview.recipientCount === 1 ? 'destinatario' : 'destinatarios'} · sin incluir comisión` : 'Vas a ver el total antes de confirmar.'}</small></div>
                <span className="payment-preview-icon"><ArrowUpRight size={19}/></span>
              </div>
              <button className="primary-button" disabled={!duplicateAcknowledged || (policyReview !== null && !policyReview.allowed) || trustlineBlocked} onClick={() => void pay()}><span>Revisar y enviar</span><ArrowRight size={17}/></button>
            </fieldset><div className="panel-foot"><LockKeyhole size={13}/><span>Una sola transacción. Vos aprobás antes de enviar.</span></div></section>
          <section className="panel invoice-panel" id="cobrar"><div className="panel-header"><div className="panel-title-wrap"><span className="panel-icon violet"><ArrowDownLeft size={21}/></span><div><h3>Cobro rápido</h3><p>Compartí un link y listo.</p></div></div><span className="panel-badge lilac">RECIBIR</span></div><div className="panel-divider"/>
            <div className="invoice-illustration"><div className="qr-illustration"><QrCode size={29}/></div><div><strong>Cobrar puede ser así de fácil.</strong><p>Creá una solicitud y compartila con quien quieras.</p></div><span>✦</span></div>
            <label className="field-label">Activo del cobro<select value={paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code} onChange={e => selectPayAsset(e.target.value)}><option value="XLM">XLM · Nativo</option><option value="USDC" disabled={network !== 'testnet'}>USDC · Testnet</option>{TESTNET_EURC && <option value="EURC" disabled={network !== 'testnet'}>EURC · Testnet · emisor no verificado</option>}</select></label>{paymentAsset.type === 'credit' && <p className="asset-network-note">{paymentAsset.code} clásico · Testnet únicamente · emisor: <code>{paymentAsset.issuer}</code>. Verificá la trustline; no es EURC Mainnet verificado.</p>}{paymentAsset.type === 'native' && <FiatXlmConverter onApply={amount => { setInvoiceAmount(amount); setInvoiceLink(''); }} label="Usar monto convertido en el cobro"/>}<label className="field-label">Monto a solicitar <span className="optional">Opcional</span><div className="input-suffix"><input value={invoiceAmount} onChange={e => { setInvoiceAmount(e.target.value); setInvoiceLink(''); }} inputMode="decimal" placeholder="0.00"/><span>{paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code}</span></div></label>
            <label className="field-label">Concepto <span className="optional">Opcional</span><input value={description} onChange={e => { setDescription(e.target.value); setInvoiceLink(''); }} maxLength={200} placeholder="Ej. cena, diseño, alquiler..."/></label>
            <button className="secondary-button" disabled={!address || busy} onClick={makeInvoice}><Link2 size={17}/><span>Generar link de cobro</span><ArrowRight size={17}/></button>
            {!address && <div className="invoice-hint">Conectá tu wallet para crear una solicitud.</div>}
            {invoiceLink && <div className="invoice-result"><QRCodeSVG value={invoiceLink} size={144} /><div className="invoice-result-details"><strong>Tu solicitud está lista</strong><p>{invoiceAmount || 'Monto abierto'} {paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code} · {network === 'testnet' ? 'Testnet' : 'Mainnet'}. Al abrirlo, el pagador verá un checkout con Freighter.</p><textarea readOnly value={invoiceLink} aria-label="Link de cobro"/><button className="copy-link" onClick={() => void copy(invoiceLink, 'invoice')}>{copied === 'invoice' ? <Check size={15}/> : <Clipboard size={15}/>} {copied === 'invoice' ? 'Link copiado' : 'Copiar link'}</button><button className="copy-link" type="button" onClick={() => setPosMode(true)}><QrCode size={15}/> Abrir modo comercio</button></div></div>}
            <div className="panel-foot"><ShieldCheck size={14}/><span>El link no mueve fondos automáticamente.</span></div></section>
          </div></div></div>
        <section className="activity-section" id="actividad"><div className="activity-heading"><div><div className="eyebrow muted">SIEMPRE AL TANTO</div><h2>Actividad de tu cuenta</h2><p>Consultas de red e historial guardado, claramente separados.</p></div><span className="history-label"><span/> RED + DISPOSITIVO</span></div><AccountActivity address={address} network={network}/><div className="activity-heading activity-local-heading"><div><div className="eyebrow muted">EN ESTE NAVEGADOR</div><h3>Recibos locales</h3><p>Recibos guardados en este dispositivo, no un índice completo de la red.</p></div><span className="history-label"><span/> HISTORIAL LOCAL</span></div><div className="activity-card">{visibleHistory.length === 0 ? <div className="empty-activity"><span><Activity size={21}/></span><div><strong>Todavía no hay movimientos</strong><p>Cuando hagas una transacción, aparecerá acá.</p></div><a href="#pagar">Hacer un pago <ArrowRight size={15}/></a></div> : <ul className="history">{visibleHistory.map(r => <li key={`${r.network}:${r.hash}`}><span className="history-icon"><ArrowUpRight size={18}/></span><div className="history-info"><strong>{r.summary}</strong><span>{new Date(r.timestamp).toLocaleString('es-AR')}{r.ledger !== undefined ? ` · Ledger ${r.ledger}` : ''}</span><span className="history-hash" title={r.hash}>Hash: {shortAddress(r.hash)}</span></div><span className={`tx-status ${r.status}`}>{r.status === 'success' ? 'Confirmada' : r.status === 'pending' ? 'Pendiente' : 'Fallida'}</span><button className="copy-hash" type="button" onClick={() => void copy(r.hash, `hash:${r.hash}`)} aria-label={`Copiar hash ${r.hash}`} title="Copiar hash">{copied === `hash:${r.hash}` ? <Check size={17}/> : <Copy size={17}/>}</button><a href={`/?receipt=${encodeURIComponent(r.hash)}&network=${r.network}`} aria-label={`Abrir recibo imprimible de ${r.hash}`} title="Ver recibo y guardar PDF"><FileText size={17}/></a>{r.type === 'split_payment' && <button className="copy-hash" type="button" onClick={() => downloadBatchReceiptCsv(r)} aria-label={`Descargar CSV del lote ${r.hash}`} title="Descargar recibo de lote CSV"><Download size={17}/></button>}<a href={transactionUrl(r.network, r.hash)} target="_blank" rel="noreferrer" aria-label={`Ver transacción ${r.hash} en Stellar Expert`} title="Abrir en Stellar Expert"><ExternalLink size={17}/></a></li>)}</ul>}</div><p className="activity-disclaimer">Guardado en este navegador. Si una transacción queda pendiente, verificá el hash antes de reintentar.</p></section>
        </>}
        <footer><span>© BalsePay Protocol <span className="footer-dot">·</span> Hecho para mover ideas.</span><span><Globe2 size={14}/> Stellar {network === 'testnet' ? 'Testnet' : 'Mainnet'} <span className="footer-dot">·</span> {busy && <LoaderCircle className="spin" size={14}/>} {statusText[status]}</span></footer>
        <p className="scope-note">El Vault Soroban está desplegado en Testnet, pero sus flujos end-to-end no están demostrados. Probá únicamente con Testnet. <a href="https://www.freighter.app/" target="_blank" rel="noreferrer">¿Necesitás Freighter? <ExternalLink size={12}/></a></p>
      </main>
    </div>
    {posMode && <div className="pos-overlay" role="dialog" aria-modal="true" aria-labelledby="pos-title"><header className="pos-header"><strong id="pos-title">BalsePay · Modo comercio</strong><button type="button" autoFocus onClick={() => setPosMode(false)} aria-label="Cerrar modo comercio"><X size={22}/></button></header><main className="pos-main"><span className="pos-kicker">SOLICITUD DE PAGO · STELLAR {network.toUpperCase()}</span><h1>{invoiceAmount ? `${invoiceAmount} ${paymentAsset.type === 'native' ? 'XLM' : paymentAsset.code}` : 'Escaneá para pagar'}</h1>{description && <p className="pos-description">{description}</p>}<div className="pos-qr"><QRCodeSVG value={invoiceLink} size={Math.max(180, Math.min(440, typeof window === 'undefined' ? 360 : Math.floor(Math.min(window.innerWidth - 64, window.innerHeight - 310))))} level="M" title="Escaneá esta solicitud de pago"/></div><p className="pos-instruction">Escaneá con una wallet Stellar para revisar y pagar.</p>{incomingNotice && <p className="pos-incoming" role="status"><Check size={18}/> {incomingNotice.text} Confirmá el hash antes de marcar la venta como pagada.</p>}<button type="button" className={`pos-sound-toggle ${posSoundEnabled ? 'enabled' : ''}`} onClick={() => { const next = !posSoundEnabled; setPosSoundEnabled(next); if (next) playIncomingPaymentTone(); }} aria-pressed={posSoundEnabled}>{posSoundEnabled ? 'Aviso sonoro activado' : 'Activar aviso sonoro'}</button></main></div>}
    {!posMode && <SystemIsland/>}
    {!posMode && <BalseOrbit network={network} address={address} networkVerified={networkVerified} balances={balances} updatedAt={balancesUpdatedAt} balanceHidden={balanceHidden} onToggleBalance={() => setBalanceHidden(value => !value)} busy={busy} incoming={incomingNotice?.notice ?? null} history={visibleHistory} onConnect={() => void connect()} onAssistant={() => setAssistantOpenRequest(value => value + 1)} onRefresh={() => { if (address) void import('./lib/wallet').then(({ getBalances }) => getBalances(network, address)).then(nextBalances => { setBalances(nextBalances); setBalancesUpdatedAt(new Date()); }).catch(e => setError(message(e))); }} onNavigate={target => { if (target === 'account') { setActivePage('account'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; } setActivePage('home'); window.setTimeout(() => document.getElementById(target === 'pay' ? 'pagar' : target === 'request' ? 'cobrar' : 'actividad')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0); }}/ >}
    <NetworkStatusBar network={network}/>
    <AssistantDrawer network={network} walletConnected={Boolean(address)} marketAssets={marketAssets} onApplyDraft={applyAssistantDraft} onAgentAction={handleAgentAction} openRequest={assistantOpenRequest}/>
  </div>;
}
