import { flushSync } from 'react-dom';
import type { Theme } from '../ThemeToggle';

type MotionEnvironment = {
  prefersReducedMotion: boolean;
  startViewTransition?: (callback: () => void) => { finished?: Promise<void> };
  rootClasses: Pick<DOMTokenList, 'add' | 'remove'>;
  schedule: (callback: () => void, delayMs: number) => unknown;
};

function browserMotionEnvironment(): MotionEnvironment {
  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => { finished?: Promise<void> };
  };
  return {
    prefersReducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    startViewTransition: doc.startViewTransition?.bind(doc),
    rootClasses: doc.documentElement.classList,
    schedule: (callback, delayMs) => window.setTimeout(callback, delayMs),
  };
}

/** Apply a theme toggle through View Transitions, with a motion-aware CSS fallback. */
export function toggleThemeWithMotion(current: Theme, setTheme: (theme: Theme) => void, environment = browserMotionEnvironment()): void {
  const next: Theme = current === 'dark' ? 'light' : 'dark';
  const apply = () => flushSync(() => setTheme(next));
  if (environment.prefersReducedMotion) { apply(); return; }

  if (environment.startViewTransition) {
    try {
      const transition = environment.startViewTransition(apply);
      void transition.finished?.catch(() => {});
      return;
    } catch { /* Fall back to CSS if the browser rejects a transition in progress. */ }
  }

  environment.rootClasses.add('theme-morph');
  apply();
  environment.schedule(() => environment.rootClasses.remove('theme-morph'), 280);
}
