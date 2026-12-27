import { describe, expect, it, vi } from 'vitest';
import { toggleThemeWithMotion } from './themeTransition';

type TestClasses = Pick<DOMTokenList, 'add' | 'remove'> & { contains: (name: string) => boolean };
function environment(options: { reduced?: boolean; transition?: (callback: () => void) => { finished?: Promise<void> } } = {}) {
  const classes = new Set<string>();
  const rootClasses: TestClasses = {
    add: name => { classes.add(name); },
    remove: name => { classes.delete(name); },
    contains: name => classes.has(name),
  };
  const scheduled: Array<() => void> = [];
  return {
    value: {
      prefersReducedMotion: options.reduced ?? false,
      startViewTransition: options.transition,
      rootClasses,
      schedule: vi.fn((callback: () => void) => { scheduled.push(callback); return scheduled.length; }),
    },
    classes,
    scheduled,
  };
}

describe('theme transition', () => {
  it('commits the theme change inside View Transitions when supported', () => {
    const setTheme = vi.fn();
    const transition = vi.fn((callback: () => void) => { callback(); return { finished: Promise.resolve() }; });
    const env = environment({ transition });

    toggleThemeWithMotion('dark', setTheme, env.value);

    expect(transition).toHaveBeenCalledOnce();
    expect(setTheme).toHaveBeenCalledWith('light');
    expect(env.classes.has('theme-morph')).toBe(false);
  });

  it('uses a CSS fallback and schedules removal of the transition class', () => {
    const setTheme = vi.fn();
    const env = environment();

    toggleThemeWithMotion('light', setTheme, env.value);

    expect(setTheme).toHaveBeenCalledWith('dark');
    expect(env.classes.has('theme-morph')).toBe(true);
    expect(env.value.schedule).toHaveBeenCalledWith(expect.any(Function), 280);
    env.scheduled[0]();
    expect(env.classes.has('theme-morph')).toBe(false);
  });

  it('changes immediately without adding motion when reduced motion is requested', () => {
    const setTheme = vi.fn();
    const transition = vi.fn();
    const env = environment({ reduced: true, transition });

    toggleThemeWithMotion('dark', setTheme, env.value);

    expect(setTheme).toHaveBeenCalledWith('light');
    expect(transition).not.toHaveBeenCalled();
    expect(env.classes.has('theme-morph')).toBe(false);
    expect(env.value.schedule).not.toHaveBeenCalled();
  });
});
