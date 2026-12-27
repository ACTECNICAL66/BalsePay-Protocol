import { Activity, BookOpen, Send } from 'lucide-react';

export type MainWorkspace = 'home' | 'community' | 'developer';
export const MAIN_WORKSPACES: readonly { id: MainWorkspace; label: string; shortLabel: string; icon: typeof Send }[] = [
  { id: 'home', label: 'Pagos', shortLabel: 'Pagos', icon: Send },
  { id: 'community', label: 'Comunidad & Coordinación', shortLabel: 'Comunidad', icon: Activity },
  { id: 'developer', label: 'Developer Hub', shortLabel: 'Developer Hub', icon: BookOpen },
];

export function WorkspaceDock({ active, onNavigate }: { active: MainWorkspace | null; onNavigate: (workspace: MainWorkspace) => void }) {
  return <nav className="sidebar-nav primary-dock" aria-label="Espacios principales" data-motion="workspace-navigation" data-active-workspace={active ?? 'secondary'}>
    {MAIN_WORKSPACES.map(({ id, label, icon: Icon }) => <a key={id} aria-current={active === id ? 'page' : undefined} className={active === id ? 'nav-active' : ''} href={`#${id}`} onClick={event => { event.preventDefault(); onNavigate(id); }}><Icon size={18}/>{label}{active === id && <span className="nav-dot"/>}</a>)}
  </nav>;
}

export function WorkspaceTabs({ active, onNavigate }: { active: MainWorkspace | null; onNavigate: (workspace: MainWorkspace) => void }) {
  return <nav className="workspace-tabs" role="tablist" aria-label="Espacios principales" data-motion="workspace-navigation" data-active-workspace={active ?? 'secondary'}>
    {MAIN_WORKSPACES.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" aria-selected={active === id} className={active === id ? 'is-active' : ''} onClick={() => onNavigate(id)}><Icon size={17}/>{label}</button>)}
  </nav>;
}
