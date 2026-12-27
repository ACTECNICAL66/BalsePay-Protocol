import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import CommunityPanel from './CommunityPanel';
import { Keypair } from '@stellar/stellar-sdk';

const address = Keypair.fromRawEd25519Seed(new Uint8Array(32).fill(41)).publicKey();
describe('community chat and signed profile panel', () => {
  it('clearly labels the community feed as server-backed periodic polling', () => {
    const html = renderToStaticMarkup(<CommunityPanel address="" network="testnet"/>);
    expect(html).toContain('Comunidad / Coordinación');
    expect(html).toContain('Sincroniza cada 8 s');
    expect(html).toContain('Sincronización periódica, no tiempo real.');
    expect(html).toContain('Conectá Freighter para publicar');
  });
  it('renders a social coordination feed, identity sidebar, participant area, and privacy transparency', () => {
    const html = renderToStaticMarkup(<CommunityPanel address="" network="testnet"/>);
    expect(html).toContain('Compartí una actualización');
    expect(html).toContain('Feed de coordinación');
    expect(html).toContain('Tu Identidad Web3');
    expect(html).toContain('Participantes recientes');
    expect(html).toContain('Mensajes públicos, firmados por wallet');
    expect(html).toContain('0/280');
  });
  it('renders wallet nickname and signed-message controls only in the connected view', () => {
    const html = renderToStaticMarkup(<CommunityPanel address={address} network="testnet"/>);
    expect(html).toContain('Apodo único');
    expect(html).toContain('Registrar apodo · firmar SEP-53');
    expect(html).toContain('Firmar y Publicar (SEP-53)');
    expect(html).toContain('280');
    expect(html).toContain('Mensajes públicos, firmados por wallet.');
  });
});
