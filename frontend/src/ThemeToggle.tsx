import { Moon, Sun } from 'lucide-react';

export type Theme = 'light' | 'dark';
export function ThemeToggle({ theme, onToggle, language = 'es' }: { theme: Theme; onToggle: () => void; language?: 'es' | 'en' }) {
  const label = language === 'en' ? (theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode') : (theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro');
  return <button className="theme-toggle" type="button" onClick={onToggle} aria-label={label} title={label}>
    {theme === 'dark' ? <Sun size={17}/> : <Moon size={17}/>}
  </button>;
}
