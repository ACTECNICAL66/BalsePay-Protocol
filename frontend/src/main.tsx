import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const Mission19 = lazy(() => import('./Mission19'));
const Mission20 = lazy(() => import('./Mission20'));
const MissionMainnet = lazy(() => import('./MissionMainnet'));
const DocsPortal = lazy(() => import('./docs/DocsPortal'));
const path = window.location.pathname;
const Page = path === '/mission-mainnet' ? MissionMainnet : path === '/mission-20' ? Mission20 : path === '/mission-19' ? Mission19 : path === '/docs' ? DocsPortal : App;

function LoadingScreen() {
  return <div role="status" aria-live="polite" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#477759', fontFamily: 'system-ui, sans-serif', fontSize: '14px', fontWeight: 650 }}>Cargando BalsePay…</div>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><Suspense fallback={<LoadingScreen/>}><Page/></Suspense></StrictMode>);
