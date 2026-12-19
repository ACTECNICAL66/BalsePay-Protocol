import { isValidStellarPublicKey } from './stellarStrKey';

export interface MarketAsset { id: string; symbol: string; name: string; price: number; change24h: number }
export interface MarketContext {
  assets: MarketAsset[];
  fearAndGreed?: number;
  network: 'TESTNET' | 'MAINNET';
  walletConnected: boolean;
  xlmArs?: number;
}
export type AgentAction = { type: 'FILL_PAYMENT'; payload: { destination: string; amount: number; asset: 'XLM' | 'USDC' } } | { type: 'SELECT_COIN'; payload: string } | { type: 'OPEN_FAUCET' };
export interface AgentResponse { text: string; action?: AgentAction; suggestions?: string[] }
const numberPattern = '(\\d+(?:[.,]\\d+)?)';
const usd = (value: number) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 4 }).format(value);

export function processUserMessage(input: string, context: MarketContext): AgentResponse {
  const query = input.trim().toLocaleLowerCase('es-AR');
  if (!query) return { text: 'Escribí una consulta o elegí una sugerencia.', suggestions: ['Precio de XLM', '100 USD a XLM', 'Ayuda Testnet'] };

  const addressMatch = input.match(/\bG[A-Z2-7]{55}\b/);
  if (/\b(enviar|pagar|transferir)\b/.test(query)) {
    if (!addressMatch || !isValidStellarPublicKey(addressMatch[0])) return { text: 'Para preparar el pago necesito una dirección pública Stellar G válida. El borrador solo completará el formulario; vos revisarás y firmarás en Freighter.', suggestions: ['¿Cómo conecto Freighter?', 'Precio de XLM'] };
    const amountMatch = query.match(new RegExp(`${numberPattern}\\s*(xlm|usdc)?`));
    const amount = amountMatch ? Number(amountMatch[1].replace(',', '.')) : 0;
    if (!Number.isFinite(amount) || amount <= 0) return { text: 'Indicá un monto mayor a cero, por ejemplo: “enviar 25 XLM a G...”. No se prepara ni envía nada todavía.' };
    const asset = amountMatch?.[2]?.toUpperCase() === 'USDC' ? 'USDC' : 'XLM';
    if (asset === 'USDC' && context.network !== 'TESTNET') return { text: 'USDC solo está habilitado aquí en Testnet. Cambiá la red y verificá el emisor y la trustline antes de firmar.' };
    return { text: `Borrador local: ${amount} ${asset} hacia ${addressMatch[0].slice(0, 6)}…${addressMatch[0].slice(-4)}. Revisá el formulario, la red, el emisor y la comisión; Freighter pedirá tu aprobación. No se firmó ni envió nada.`, action: { type: 'FILL_PAYMENT', payload: { destination: addressMatch[0], amount, asset } }, suggestions: ['¿Cuánto cobra de comisión?', 'Estado de red'] };
  }

  const conversion = query.match(new RegExp(`${numberPattern}\\s*(usd|xlm)\\s*(?:a|en)\\s*(xlm|usd)`));
  if (conversion) {
    const amount = Number(conversion[1].replace(',', '.')); const xlm = context.assets.find(a => a.symbol.toLowerCase() === 'xlm');
    if (!Number.isFinite(amount) || amount <= 0) return { text: 'Ingresá un monto mayor a cero para convertir.' };
    if (!xlm || !Number.isFinite(xlm.price) || xlm.price <= 0) return { text: 'No hay una cotización actual de XLM disponible. Actualizá los datos del mercado e intentá de nuevo.' };
    return conversion[2] === 'usd'
      ? { text: `Con XLM a $${usd(xlm.price)} USD, $${usd(amount)} USD equivalen aproximadamente a ${(amount / xlm.price).toFixed(4)} XLM. Conversión indicativa, no es precio de ejecución.` }
      : { text: `${amount} XLM equivalen aproximadamente a $${usd(amount * xlm.price)} USD. Conversión indicativa, no es precio de ejecución.` };
  }

  const asset = [...context.assets].sort((a, b) => b.symbol.length - a.symbol.length).find(a => new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(a.symbol)}([^\\p{L}\\p{N}]|$)`, 'iu').test(query) || query.includes(a.name.toLocaleLowerCase('es-AR')));
  if (asset && /\b(precio|cu[aá]nto|cotiza|valor)\b/.test(query)) {
    const trend = asset.change24h >= 0 ? `subió ${asset.change24h.toFixed(2)}%` : `bajó ${Math.abs(asset.change24h).toFixed(2)}%`;
    return { text: `${asset.name} (${asset.symbol.toUpperCase()}) cotiza a $${usd(asset.price)} USD y ${trend} en las últimas 24 horas. Cotización informativa.`, action: { type: 'SELECT_COIN', payload: asset.id }, suggestions: [`100 USD a ${asset.symbol.toLowerCase()}`, 'Cómo está el mercado'] };
  }
  if (/\b(mercado|miedo|sentimiento)\b/.test(query)) {
    const fear = context.fearAndGreed == null ? '' : ` El índice de Miedo y Codicia está en ${context.fearAndGreed}/100.`;
    return { text: `Datos públicos de mercado; la red seleccionada es ${context.network}.${fear} Son referencias, no recomendaciones de inversión.`, suggestions: ['Precio de XLM', '100 USD a XLM'] };
  }
  if (/\b(freighter|billetera|conectar)\b/.test(query)) return { text: context.walletConnected ? `Freighter está conectada. Confirmá que coincida con ${context.network}; cada transacción requiere tu revisión y aprobación manual.` : 'Instalá la extensión oficial Freighter y usá “Conectar billetera”. La frase semilla y las claves privadas nunca se comparten con BalsePay.', suggestions: ['¿Cómo consigo XLM de prueba?', '¿Cuánto cobra de comisión?'] };
  if (/\b(testnet|prueba|faucet|gratis)\b/.test(query)) return { text: `Testnet usa fondos de prueba sin valor real. ${context.walletConnected ? 'Podés abrir Friendbot para solicitar XLM de prueba a tu cuenta.' : 'Conectá primero una cuenta pública de Testnet; nunca ingreses una clave privada en el faucet.'}`, ...(context.network === 'TESTNET' ? { action: { type: 'OPEN_FAUCET' as const } } : {}), suggestions: ['Conectar Freighter', 'Precio de XLM'] };
  if (/\b(comisi[oó]n|fee|costo)\b/.test(query)) return { text: 'La comisión base mínima de Stellar es 100 stroops (0.00001 XLM) por operación; la comisión efectiva puede variar según la red y las condiciones actuales. Verificá siempre el total en Freighter.' };
  return { text: 'Puedo consultar cotizaciones cargadas, convertir USD/XLM, preparar un borrador de pago y explicar Freighter o Testnet. No accedo a secretos ni envío fondos.', suggestions: ['Precio de XLM', '100 USD a XLM', '¿Cómo consigo XLM de prueba?', '¿Cuánto cobra de comisión?'] };
}
function escapeRegExp(value: string): string { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
