import { useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, FileText } from 'lucide-react';
import balsepayLogo from '../assets/balsepay-logo.webp';
import { ThemeToggle } from '../ThemeToggle';
import type { Theme } from '../ThemeToggle';
import { toggleThemeWithMotion } from '../lib/themeTransition';
import ProtocolDocs from './ProtocolDocs';
import './docs-portal.css';

function savedTheme(): Theme {
  try { const value = localStorage.getItem('balsepay.theme'); if (value === 'light' || value === 'dark') return value; } catch { /* Keep the dark terminal as the default. */ }
  return 'dark';
}
export default function DocsPortal() {
  const [theme, setTheme] = useState<Theme>(savedTheme);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try { localStorage.setItem('balsepay.theme', theme); } catch { /* The theme remains active for this visit. */ }
  }, [theme]);
  return <div className="docs-portal" data-theme={theme}>
    <header className="docs-topbar">
      <a className="docs-brand" href="/" aria-label="BalsePay, volver al inicio"><img src={balsepayLogo} alt=""/><span>balse<span>pay</span><small>PROTOCOL</small></span></a>
      <div className="docs-breadcrumb"><FileText size={15}/><span>Documentación</span><span className="docs-slash">/</span><strong>Guía de producto</strong></div>
      <div className="docs-top-actions"><ThemeToggle theme={theme} onToggle={() => toggleThemeWithMotion(theme, setTheme)}/><a className="docs-app-link" href="/?app=1">Abrir aplicación <ArrowUpRight size={15}/></a></div>
    </header>
    <div className="docs-mobile-back"><a href="/"><ArrowLeft size={15}/> Volver al sitio</a></div>
    <main className="docs-main"><ProtocolDocs/></main>
    <footer className="docs-bottom"><span>Documentación de BalsePay Protocol</span><a href="/">Volver al sitio principal <ArrowLeft size={13}/></a></footer>
  </div>;
}
