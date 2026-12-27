import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const motionCss = readFileSync(fileURLToPath(new URL('./motion.css', import.meta.url)), 'utf8');
const appSource = readFileSync(fileURLToPath(new URL('./App.tsx', import.meta.url)), 'utf8');

describe('motion and workspace transitions', () => {
  it('stagger-reveals the app shell and animates page changes with the requested curve and timings', () => {
    expect(appSource).toContain('app-booting');
    expect(appSource).toContain('workspace-page-transition');
    expect(appSource).toContain('key={activePage}');
    expect(motionCss).toContain('app-booting > .sidebar');
    expect(motionCss).toContain('.app-booting .topbar');
    expect(motionCss).toContain('.app-booting > .app-main > .workspace-tabs');
    expect(motionCss).toContain('balse-page-in 280ms cubic-bezier(.16, 1, .3, 1)');
  });

  it('includes the active-tab indicator and reduced-motion overrides', () => {
    expect(motionCss).toContain('.workspace-tabs button.is-active::after');
    expect(motionCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(motionCss).toContain('transition-duration: 0ms !important');
  });
});
