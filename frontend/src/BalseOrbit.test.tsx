import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import BalseOrbit from './BalseOrbit';

const props = {
  network: 'testnet' as const, address: '', networkVerified: false, balances: [], updatedAt: null,
  balanceHidden: false, onToggleBalance: vi.fn(), busy: false, incoming: null, history: [],
  onConnect: vi.fn(), onRefresh: vi.fn(), onAssistant: vi.fn(), onNavigate: vi.fn(),
};

describe('Balse Orbit', () => {
  it('presenta una isla colapsada, informa Testnet y no inventa un saldo', () => {
    const html = renderToStaticMarkup(<BalseOrbit {...props}/>);
    expect(html).toContain('Expandir Balse Orbit');
    expect(html).toContain('TESTNET');
    expect(html).toContain('Conectá tu wallet');
    expect(html).not.toContain('0 XLM');
  });
});
