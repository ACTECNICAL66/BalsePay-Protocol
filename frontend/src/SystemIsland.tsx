import { Bell, BellRing, ChevronDown, ChevronUp, CloudSun, Download, Monitor, Orbit, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import './system-island.css';
import './system-island-polish.css';

type Notice = { id: number; title: string; detail: string; at: Date };

/** Browser-scoped notification hub; browsers do not expose the host OS notification feed. */
export default function SystemIsland() {
  const [expanded, setExpanded] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() => typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [clock, setClock] = useState(() => new Date());
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const [battery, setBattery] = useState<string | null>(null);
  const [weather, setWeather] = useState<{ temperature: number; code: number; place: string } | null>(null);
  const [weatherState, setWeatherState] = useState<'idle' | 'loading' | 'error'>('idle');

  useEffect(() => {
    const tick = window.setInterval(() => setClock(new Date()), 30_000);
    const updateOnline = () => setOnline(navigator.onLine);
    window.addEventListener('online', updateOnline); window.addEventListener('offline', updateOnline);
    if ('getBattery' in navigator) (navigator as Navigator & { getBattery: () => Promise<{ level: number; addEventListener: (name: string, callback: () => void) => void }> }).getBattery().then(b => { const update = () => setBattery(`${Math.round(b.level * 100)}%`); update(); b.addEventListener('levelchange', update); }).catch(() => setBattery(null));
    return () => { window.clearInterval(tick); window.removeEventListener('online', updateOnline); window.removeEventListener('offline', updateOnline); };
  }, []);

  async function loadWeather() {
    if (!navigator.geolocation) { setWeatherState('error'); return; }
    setWeatherState('loading');
    navigator.geolocation.getCurrentPosition(async position => {
      try {
        const { latitude, longitude } = position.coords;
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&timezone=auto`);
        if (!response.ok) throw new Error('weather unavailable');
        const data = await response.json();
        setWeather({ temperature: data.current.temperature_2m, code: data.current.weather_code, place: 'Ubicación aproximada' });
        setWeatherState('idle');
      } catch { setWeatherState('error'); }
    }, () => setWeatherState('error'), { timeout: 12000, maximumAge: 600000 });
  }

  useEffect(() => {
    const onNotice = (event: Event) => {
      const detail = (event as CustomEvent<{ title?: string; detail?: string }>).detail;
      const title = detail?.title?.trim();
      if (!title) return;
      const notice = { id: Date.now(), title, detail: detail.detail ?? '', at: new Date() };
      setNotices(items => [notice, ...items].slice(0, 20));
      if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(title, { body: notice.detail });
    };
    window.addEventListener('balsepay:system-notification', onNotice);
    return () => window.removeEventListener('balsepay:system-notification', onNotice);
  }, []);

  async function enableNotifications() {
    if (typeof Notification === 'undefined') { setPermission('unsupported'); return; }
    setPermission(await Notification.requestPermission());
  }

  function downloadBrandBadge() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="360" viewBox="0 0 1200 360"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#172a2d"/><stop offset="1" stop-color="#11191f"/></linearGradient><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#51e0c0"/><stop offset="1" stop-color="#398ee2"/></linearGradient></defs><rect x="2" y="2" width="1196" height="356" rx="48" fill="url(#bg)" stroke="#b4f5e4" stroke-opacity=".32" stroke-width="4"/><g transform="translate(70 55)" fill="none" stroke="url(#a)" stroke-width="12"><ellipse cx="125" cy="125" rx="104" ry="42" transform="rotate(45 125 125)"/><ellipse cx="125" cy="125" rx="104" ry="42" transform="rotate(-45 125 125)"/><ellipse cx="125" cy="125" rx="104" ry="42"/></g><circle cx="195" cy="180" r="13" fill="#a0ffe5"/><text x="360" y="165" fill="#f4fbff" font-family="Inter,Arial,sans-serif" font-size="56" font-weight="700">BalsePay Protocol</text><rect x="360" y="205" width="330" height="54" rx="27" fill="#ffffff" fill-opacity=".09" stroke="#ffffff" stroke-opacity=".17"/><text x="385" y="242" fill="#bed0d9" font-family="Inter,Arial,sans-serif" font-size="27">Stellar Web3 Engine</text></svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = 'balsepay-protocol-brand-badge.svg'; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const weatherDescription = weather ? (weather.code === 0 ? 'Despejado' : weather.code <= 3 ? 'Parcialmente nublado' : weather.code <= 48 ? 'Niebla' : weather.code <= 67 ? 'Lluvia' : weather.code <= 77 ? 'Nieve' : weather.code <= 82 ? 'Chaparrones' : 'Tormenta') : '';

  return <aside className={`system-island ${expanded ? 'open' : ''}`} aria-label="Centro de notificaciones">
    {!expanded ? <button className="system-island-pill" type="button" onClick={() => setExpanded(true)} aria-expanded="false" aria-label={`Abrir BalsePay Protocol, ${notices.length} notificaciones`}><span className="system-island-mark"><Orbit size={22}/></span><span className="system-island-brand"><strong>BalsePay Protocol</strong><small>Stellar Web3 Engine</small></span><span className={`system-island-online ${online ? 'online' : ''}`}/>{notices.length > 0 && <b>{notices.length}</b>}<ChevronDown size={15}/></button> : <section className="system-island-panel" role="region" aria-label="Notificaciones generales">
      <header><span className="system-island-mark"><Orbit size={22}/></span><div><strong>BalsePay Protocol</strong><small>Stellar Web3 Engine · centro de actividad</small></div><button className="system-island-download" type="button" onClick={downloadBrandBadge} title="Descargar placa de marca SVG"><Download size={15}/><span>Descargar</span></button><button type="button" onClick={() => setExpanded(false)} aria-label="Cerrar centro"><X size={16}/></button></header>
      <div className="system-island-status"><span className={online ? 'online' : ''}/><strong>{online ? 'Conectado' : 'Sin conexión'}</strong><small>{clock.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</small><b>{notices.length} {notices.length === 1 ? 'aviso' : 'avisos'}</b></div>
      {permission !== 'granted' && <button className="system-island-permission" type="button" onClick={() => void enableNotifications()}>{permission === 'unsupported' ? 'Este navegador no admite notificaciones web' : permission === 'denied' ? 'Permiso bloqueado; revisá la configuración del sitio' : 'Activar avisos del navegador'}</button>}
      <div className="system-island-widgets"><section><span><CloudSun size={14}/> Clima</span>{weather ? <strong>{Math.round(weather.temperature)}°C · {weatherDescription}<small>{weather.place}</small></strong> : <button type="button" disabled={weatherState === 'loading'} onClick={() => void loadWeather()}>{weatherState === 'loading' ? 'Consultando…' : weatherState === 'error' ? 'No disponible · reintentar' : 'Permitir ubicación y consultar'}</button>}</section><section><span><Monitor size={14}/> Dispositivo</span><strong>{online ? 'En línea' : 'Sin conexión'}<small>{clock.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · {navigator.language || 'Idioma no disponible'}{battery ? ` · Batería ${battery}` : ''}</small><small>{window.screen.width} × {window.screen.height} · {navigator.platform || 'Plataforma web'}</small></strong></section></div>
      {notices.length ? <ul>{notices.map(notice => <li key={notice.id}><strong>{notice.title}</strong>{notice.detail && <p>{notice.detail}</p>}<time>{notice.at.toLocaleTimeString()}</time></li>)}</ul> : <p className="system-island-empty">No hay avisos nuevos. Este centro agrupa eventos publicados por BalsePay y avisos web autorizados; no puede leer notificaciones de otras aplicaciones.</p>}
      {notices.length > 0 && <footer><button type="button" onClick={() => setNotices([])}>Limpiar avisos</button><button type="button" onClick={() => setExpanded(false)}><ChevronUp size={13}/> Colapsar</button></footer>}
    </section>}
  </aside>;
}
