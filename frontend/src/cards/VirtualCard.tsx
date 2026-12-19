import { useRef, useState, type CSSProperties, type PointerEvent, type KeyboardEvent } from 'react';
import { CreditCard, Download, LockKeyhole, Move, RotateCcw, Sparkles, Wallet } from 'lucide-react';
import './virtual-card.css';

/** Visual prototype only: no issuer, PAN, wallet balance, or payment capability is connected. */
export default function VirtualCard() {
  const [flipped, setFlipped] = useState(false);
  const [holderName, setHolderName] = useState('YOUR NAME');
  const [skin, setSkin] = useState<'forest' | 'midnight' | 'copper' | 'ocean' | 'plum' | 'pearl' | 'ruby' | 'sapphire'>('forest');
  const [finish, setFinish] = useState<'satin' | 'gloss' | 'matte' | 'metallic'>('satin');
  const [texture, setTexture] = useState<'contour' | 'carbon' | 'linen' | 'speckle'>('contour');
  const [premium, setPremium] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0, rx: 0, ry: 0 });
  const [moving, setMoving] = useState(false);
  const drag = useRef<{ pointerId: number; startX: number; startY: number; x: number; y: number } | null>(null);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || flipped) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, x: position.x, y: position.y };
    setMoving(true);
  }
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    const dx = Math.max(-65, Math.min(65, drag.current.x + event.clientX - drag.current.startX));
    const dy = Math.max(-48, Math.min(48, drag.current.y + event.clientY - drag.current.startY));
    setPosition({ x: dx, y: dy, rx: Math.max(-13, Math.min(13, -(event.clientY - drag.current.startY) * .2)), ry: Math.max(-18, Math.min(18, (event.clientX - drag.current.startX) * .24)) });
  }
  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    drag.current = null;
    setMoving(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 18 : 8;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      setPosition(current => ({ ...current, x: Math.max(-65, Math.min(65, current.x + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0))), y: Math.max(-48, Math.min(48, current.y + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0))) }));
    }
  }
  function resetCard() { setPosition({ x: 0, y: 0, rx: 0, ry: 0 }); setFlipped(false); }
  function downloadDesign() {
    const palettes: Record<typeof skin, [string, string, string]> = { forest: ['#0c4033','#176044','#61b77c'], midnight: ['#101a36','#283d70','#778fcc'], copper: ['#40231c','#8f4b32','#d69a6b'], ocean: ['#062f46','#087e9d','#6ad6d1'], plum: ['#321c45','#70408c','#c08adb'], pearl: ['#e9f0eb','#b9ccc2','#718c7c'], ruby: ['#421b28','#9a3046','#e7787a'], sapphire: ['#102b57','#2456a1','#7eb7f1'] };
    const [a, b, c] = palettes[skin];
    const safeName = (holderName.trim() || 'YOUR NAME').replace(/[&<>"']/g, '');
    const textureDefs = texture === 'carbon' ? '<pattern id="t" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 0h6v6H0zm6 6h6v6H6z" fill="#ffffff" opacity=".08"/></pattern>' : texture === 'linen' ? '<pattern id="t" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0v8M4 0v8M0 0h8M0 4h8" stroke="#ffffff" opacity=".08"/></pattern>' : texture === 'speckle' ? '<pattern id="t" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="3" cy="4" r="1" fill="#ffffff" opacity=".2"/><circle cx="13" cy="12" r="1.3" fill="#ffffff" opacity=".15"/></pattern>' : '<pattern id="t" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M-20 60Q20 10 100 20M-20 80Q30 30 100 40" fill="none" stroke="#ffffff" opacity=".09"/></pattern>';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1680" height="1050" viewBox="0 0 560 350"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>${textureDefs}<filter id="s"><feGaussianBlur stdDeviation="12"/></filter></defs><rect x="6" y="8" width="548" height="334" rx="34" fill="#071d14" opacity=".28" filter="url(#s)"/><rect x="2" y="2" width="556" height="336" rx="32" fill="url(#g)"/><rect x="2" y="2" width="556" height="336" rx="32" fill="url(#t)"/>${finish === 'gloss' ? '<rect x="2" y="2" width="556" height="336" rx="32" fill="#ffffff" opacity=".16"/>' : finish === 'metallic' ? '<path d="M2 210 300 2h150L2 310z" fill="#ffffff" opacity=".12"/>' : finish === 'matte' ? '<rect x="2" y="2" width="556" height="336" rx="32" fill="#000000" opacity=".08"/>' : ''}<rect x="3" y="3" width="554" height="334" rx="31" fill="none" stroke="#ffffff" stroke-opacity=".3"/><text x="36" y="56" fill="#fff" font-family="Arial,sans-serif" font-size="26" font-weight="700">b balsepay</text><text x="520" y="54" text-anchor="end" fill="#fff" opacity=".75" font-family="Arial,sans-serif" font-size="10" letter-spacing="3">${premium ? 'PREMIUM' : 'CONCEPT'}</text><rect x="44" y="125" width="56" height="43" rx="9" fill="#e5d49c"/><path d="M72 126v41M46 146h52" stroke="#826e42"/><text x="42" y="240" fill="#fff" font-family="monospace" font-size="25" letter-spacing="3">••••  ••••  ••••  2048</text><text x="42" y="281" fill="#dceade" font-family="Arial,sans-serif" font-size="10" letter-spacing="2">CARDHOLDER</text><text x="42" y="310" fill="#fff" font-family="Arial,sans-serif" font-size="17" font-weight="600">${safeName}</text><text x="520" y="310" text-anchor="end" fill="#fff" opacity=".8" font-family="Arial,sans-serif" font-size="11">NON-FUNCTIONAL DESIGN PREVIEW</text></svg>`;
    const link = document.createElement('a'); const fileUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); link.href = fileUrl; link.download = `balsepay-card-${skin}-${finish}-${texture}.svg`; link.click(); window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
  }
  const cardTransform = `translate3d(${position.x}px, ${position.y}px, 0) rotateX(${position.rx}deg) rotateY(${position.ry + (flipped ? 180 : 0)}deg)`;

  return <section className="vc-page" aria-labelledby="vc-title">
    <div className="vc-heading"><div><span className="vc-eyebrow"><Sparkles size={14}/> NUEVO CONCEPTO</span><h1 id="vc-title">Tu tarjeta virtual<span>.</span></h1><p>Una vista previa interactiva del concepto BalsePay. No es una tarjeta emitida ni permite realizar compras.</p></div><span className="vc-status"><i/> Vista previa</span></div>
    <div className="vc-layout">
      <div className="vc-stage">
        <div className={`vc-card-wrap skin-${skin} finish-${finish} texture-${texture}${premium ? ' is-premium' : ''} ${moving ? 'is-moving' : ''}`} style={{ transform: cardTransform, '--custom-a': ({ forest: '#0c4033', midnight: '#111c3a', copper: '#41251d', ocean: '#062f46', plum: '#321c45', pearl: '#e9f0eb', ruby: '#421b28', sapphire: '#102b57' } as Record<typeof skin, string>)[skin], '--custom-b': ({ forest: '#176044', midnight: '#293f75', copper: '#8f4b32', ocean: '#087e9d', plum: '#70408c', pearl: '#b9ccc2', ruby: '#9a3046', sapphire: '#2456a1' } as Record<typeof skin, string>)[skin], '--custom-c': ({ forest: '#3d9b6c', midnight: '#6178ab', copper: '#d08c60', ocean: '#6ad6d1', plum: '#c08adb', pearl: '#718c7c', ruby: '#e7787a', sapphire: '#7eb7f1' } as Record<typeof skin, string>)[skin] } as CSSProperties} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown} tabIndex={0} role="img" aria-label="Tarjeta BalsePay conceptual. Arrastrá para moverla, usá las flechas del teclado para desplazarla." aria-describedby="vc-controls">
          <article className="vc-card vc-front" aria-hidden="true">
            <div className="vc-card-top"><span className="vc-card-brand"><b>b</b> balsepay</span><span className="vc-card-kind">VIRTUAL · CONCEPT</span></div>
            <div className="vc-chip"><i/><i/><i/><i/><i/><i/></div><div className="vc-contactless">)))</div>
            <div className="vc-card-number">•••• &nbsp; •••• &nbsp; •••• &nbsp; 2048</div>
            <div className="vc-card-bottom"><div><small>CARDHOLDER</small><strong>{holderName.trim() ? holderName.trim().toUpperCase() : 'YOUR NAME'}</strong></div><div><small>VALID THRU</small><strong>•• / ••</strong></div><div className="vc-network-mark">✳</div></div>
            <span className="vc-glow"/><span className="vc-no-real">NON-FUNCTIONAL PREVIEW</span>
          </article>
          <article className="vc-card vc-back" aria-hidden="true"><div className="vc-magstripe"/><div className="vc-signature"><span>PREVIEW ONLY</span><b>•••</b></div><p>No card credentials are issued or stored by this prototype.</p><span className="vc-card-brand vc-back-brand"><b>b</b> balsepay</span></article>
        </div>
        <div className="vc-controls" id="vc-controls"><span><Move size={14}/> Arrastrá para mover</span><button type="button" onClick={() => setFlipped(value => !value)} aria-pressed={flipped}><RotateCcw size={14}/> {flipped ? 'Ver frente' : 'Girar tarjeta'}</button><button type="button" onClick={resetCard}><RotateCcw size={14}/> Centrar</button></div>
      </div>
      <aside className="vc-info"><span className="vc-info-icon"><CreditCard size={20}/></span><h2>En preparación</h2><p>La emisión y los pagos con tarjeta requieren un proveedor autorizado, controles de identidad y cumplimiento, y una integración segura. Nada de eso está conectado aquí.</p><label className="vc-name-control">Personalizá con texto ficticio<input maxLength={22} value={holderName === 'YOUR NAME' ? '' : holderName} placeholder="NOMBRE DE PRUEBA" onChange={event => setHolderName(event.target.value.replace(/[^a-zA-ZÀ-ÿ .'-]/g, '').slice(0, 22))}/></label><fieldset className="vc-picker"><legend>Paleta de color · 8 tonos</legend><div className="vc-skins" aria-label="Color de tarjeta">{(['forest','midnight','copper','ocean','plum','pearl','ruby','sapphire'] as const).map(color => <button key={color} type="button" className={`${color} ${skin === color ? 'active' : ''}`} onClick={() => setSkin(color)} aria-label={`Paleta ${color}`} aria-pressed={skin === color} title={color}/>)}</div></fieldset><div className="vc-select-row"><label>Acabado<select value={finish} onChange={event => setFinish(event.target.value as typeof finish)}><option value="satin">Satín suave</option><option value="gloss">Brillo lacado</option><option value="matte">Mate aterciopelado</option><option value="metallic">Metalizado</option></select></label><label>Textura<select value={texture} onChange={event => setTexture(event.target.value as typeof texture)}><option value="contour">Líneas topográficas</option><option value="carbon">Fibra de carbono</option><option value="linen">Lino fino</option><option value="speckle">Microgranulado</option></select></label></div><label className="vc-premium-toggle"><input type="checkbox" checked={premium} onChange={event => setPremium(event.target.checked)}/><span><b><Sparkles size={13}/> Colección Premium</b><small>Acabado y sello visual premium · solo maqueta</small></span></label><button type="button" className="vc-export" onClick={downloadDesign}><Download size={15}/> Descargar diseño vectorial 3×</button><div className="vc-info-row"><LockKeyhole size={16}/><span><strong>Diseño solamente</strong><small>Sin PAN, CVV ni fecha reales</small></span></div><div className="vc-info-row"><Wallet size={16}/><span><strong>Sin fondos ni compras</strong><small>No se conecta a tu wallet Stellar</small></span></div><button className="vc-disabled" type="button" disabled>Emisión no disponible</button><small className="vc-legal">No ingreses datos personales o financieros en esta vista previa.</small></aside>
    </div>
    <div className="vc-footnote">Prototipo visual · no afiliado a una red de tarjetas · sin funcionalidad financiera</div>
  </section>;
}
