import type { Network, PaymentMemo, StellarAsset } from './protocol';

/** Local draft, not a server-side payment, invoice or settlement record. */
export interface PaymentIntent {
  id: string;
  network: Network;
  destination: string;
  asset: StellarAsset;
  amount?: string;
  memo?: PaymentMemo;
  message?: string;
}

/** Asset identity is code + issuer + network; entries are not automatically verified. */
export interface AssetConfig {
  network: Network;
  asset: StellarAsset;
  decimals: 7;
  source: 'native' | 'custom';
}

export interface AddressBookEntry { alias: string; address: string; }
export type DemoEventType = 'payment_intent.created' | 'payment.settled' | 'vault.unlocked';
export interface DemoWebhookEvent {
  id: string;
  type: DemoEventType;
  createdAt: string;
  simulated: true;
  data: { intentId: string; network: Network };
}
