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
    expect(html).toContain('sincronización es periódica (cada 8 segundos), no en tiempo real');
    expect(html).toContain('Conectá Freighter para registrar apodo y publicar.');
  });
  it('renders wallet nickname and signed-message controls only in the connected view', () => {
    const html = renderToStaticMarkup(<CommunityPanel address={address} network="testnet"/>);
    expect(html).toContain('Apodo único');
    expect(html).toContain('Guardar apodo (firmar)');
    expect(html).toContain('Firmar y enviar');
    expect(html).toContain('280');
    expect(html).toContain('Firmar una publicación solo acredita control de la wallet');
  });
});
