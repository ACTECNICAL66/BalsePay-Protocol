import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MAIN_WORKSPACES, WorkspaceDock, WorkspaceTabs } from './WorkspaceNavigation';

describe('primary workspace navigation', () => {
  it('uses the same three destinations in the desktop dock and top tabs', () => {
    const onNavigate = vi.fn();
    const dock = renderToStaticMarkup(<WorkspaceDock active="community" onNavigate={onNavigate}/>);
    const tabs = renderToStaticMarkup(<WorkspaceTabs active="community" onNavigate={onNavigate}/>);
    for (const { label } of MAIN_WORKSPACES) { const renderedLabel = label.replace('&', '&amp;'); expect(dock).toContain(renderedLabel); expect(tabs).toContain(renderedLabel); }
    expect(dock.match(/aria-current="page"/g)).toHaveLength(1);
    expect(tabs.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(dock).toContain('data-motion="workspace-navigation"');
    expect(tabs).toContain('data-active-workspace="community"');
  });
  it('marks Pagos selected when the payment workspace is active', () => {
    const html = renderToStaticMarkup(<WorkspaceTabs active="home" onNavigate={vi.fn()}/>);
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('Pagos');
    expect(html).toContain('aria-label="Espacios principales"');
  });
});
