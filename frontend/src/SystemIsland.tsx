import { Bell, BellRing, ChevronDown, ChevronUp, CloudSun, Monitor, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import './system-island.css';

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

  const weatherDescription = weather ? (weather.code === 0 ? 'Despejado' : weather.code <= 3 ? 'Parcialmente nublado' : weather.code <= 48 ? 'Niebla' : weather.code <= 67 ? 'Lluvia' : weather.code <= 77 ? 'Nieve' : weather.code <= 82 ? 'Chaparrones' : 'Tormenta') : '';

  return <aside className={`system-island ${expanded ? 'open' : ''}`} aria-label="Centro de notificaciones">
    {!expanded ? <button className="system-island-pill" type="button" onClick={() => setExpanded(true)} aria-expanded="false" aria-label={`Notificaciones del sistema: ${notices.length}`}><span className="system-island-mark"><Bell size={14}/></span><span className="system-island-label">Centro</span>{notices.length > 0 && <b>{notices.length}</b>}<ChevronDown size={13}/></button> : <section className="system-island-panel" role="region" aria-label="Notificaciones generales">
      <header><span className="system-island-mark"><BellRing size={15}/></span><div><strong>Notificaciones</strong><small>De esta aplicación y este navegador</small></div><button type="button" onClick={() => setExpanded(false)} aria-label="Cerrar centro"><X size={16}/></button></header>
      {permission !== 'granted' && <button className="system-island-permission" type="button" onClick={() => void enableNotifications()}>{permission === 'unsupported' ? 'Este navegador no admite notificaciones web' : permission === 'denied' ? 'Permiso bloqueado; revisá la configuración del sitio' : 'Activar avisos del navegador'}</button>}
      <div className="system-island-widgets"><section><span><CloudSun size={14}/> Clima</span>{weather ? <strong>{Math.round(weather.temperature)}°C · {weatherDescription}<small>{weather.place}</small></strong> : <button type="button" disabled={weatherState === 'loading'} onClick={() => void loadWeather()}>{weatherState === 'loading' ? 'Consultando…' : weatherState === 'error' ? 'No disponible · reintentar' : 'Permitir ubicación y consultar'}</button>}</section><section><span><Monitor size={14}/> Dispositivo</span><strong>{online ? 'En línea' : 'Sin conexión'}<small>{clock.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · {navigator.language || 'Idioma no disponible'}{battery ? ` · Batería ${battery}` : ''}</small><small>{window.screen.width} × {window.screen.height} · {navigator.platform || 'Plataforma web'}</small></strong></section></div>
      {notices.length ? <ul>{notices.map(notice => <li key={notice.id}><strong>{notice.title}</strong>{notice.detail && <p>{notice.detail}</p>}<time>{notice.at.toLocaleTimeString()}</time></li>)}</ul> : <p className="system-island-empty">No hay avisos nuevos. Este centro agrupa eventos publicados por BalsePay y avisos web autorizados; no puede leer notificaciones de otras aplicaciones.</p>}
      {notices.length > 0 && <footer><button type="button" onClick={() => setNotices([])}>Limpiar avisos</button><button type="button" onClick={() => setExpanded(false)}><ChevronUp size={13}/> Colapsar</button></footer>}
    </section>}
  </aside>;
}
