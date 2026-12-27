/** Shared domain types for BalsePay. No runtime validation is performed here. */

/** The network selected in the application. */
export type Network = 'testnet' | 'mainnet';

/** Stellar account (G...) or contract (C...) address. Validate at input boundaries. */
export type StellarAddress = string;
/** Stellar account public key (G...). Validate at input boundaries. */
export type StellarPublicKey = string;
/** Unsigned decimal amount in human-readable units, stored as a string to avoid floating-point rounding. */
export type DecimalAmount = string;
/** Unix time in milliseconds, as returned by Date.now(). */
export type TimestampMs = number;
/** Unix time in seconds, as used by Soroban ledger timestamps. */
export type TimestampSeconds = number;

export type OperationStatus =
  | 'idle'
  | 'review'
  | 'loading'
  | 'signing'
  | 'submitting'
  | 'success'
  | 'error';

/** A classic Stellar asset. Issued assets are identified by both code and issuer. */
export type StellarAsset =
  | { type: 'native' }
  | { type: 'credit'; code: string; issuer: StellarPublicKey };

export interface AssetBalance {
  asset: StellarAsset;
  /** Human-readable decimal amount, not a JavaScript floating-point number. */
  balance: DecimalAmount;
  /** Omitted when the balance has no trustline limit. */
  limit?: DecimalAmount;
}

/** Snapshot of the application's wallet connection, not a claim of wallet authorization. */
export interface WalletState {
  status: OperationStatus;
  isConnected: boolean;
  publicKey: StellarPublicKey | null;
  /** Null when the wallet network cannot be determined. */
  network: Network | null;
  balances: AssetBalance[];
  error: string | null;
}

/** Amount and percentage are mutually exclusive; validate values and totals before sending. */
export type SplitRecipient =
  | { destination: StellarPublicKey; amount: DecimalAmount; percentage?: never }
  | { destination: StellarPublicKey; percentage: DecimalAmount; amount?: never };

/** Stellar text memos are limited to 28 UTF-8 bytes; ID memos are unsigned 64-bit integers. */
export type PaymentMemo =
  | { type: 'text'; value: string }
  | { type: 'id'; value: string };

export interface SplitPaymentRequest {
  network: Network;
  source: StellarPublicKey;
  asset: StellarAsset;
  recipients: SplitRecipient[];
  /** Required for percentage splits; do not mix amount and percentage recipients. */
  totalAmount?: DecimalAmount;
  memo?: PaymentMemo;
  /** Recent Horizon-recommended fee per operation in stroops; the charged fee can still differ. */
  recommendedBaseFee?: number;
}

/** On-chain vault data. The final contract ABI determines the exact serialization. */
export interface VaultRecord {
  id: string;
  depositor: StellarAddress;
  beneficiary: StellarAddress;
  /** Soroban token contract address (C...). */
  token: StellarAddress;
  /** Token amount in its smallest units, represented as an integer string. */
  amount: string;
  unlockTimestamp: TimestampSeconds;
  withdrawn: boolean;
}

export type TransactionType = 'split_payment' | 'vault_deposit' | 'vault_withdrawal' | 'escrow_create' | 'escrow_release' | 'escrow_refund' | 'escrow_keepalive' | 'trustline_create' | 'sdex_market' | 'sdex_limit' | 'sdex_cancel';
/** Pending means the final on-chain result has not yet been confirmed. */
export type TransactionStatus = 'pending' | 'success' | 'failed';

export interface TxReceiptDetails {
  source?: string;
  destination?: string;
  recipients?: Array<{ destination: string; amount: string }>;
  asset?: string;
  issuer?: string;
  /** Network-reported fee in stroops, when supplied by Horizon. */
  feeStroops?: string;
  /** Network-reported transaction creation time in ISO-8601 UTC. */
  createdAtUtc?: string;
  tokenContract?: string;
  amount?: string;
  memo?: string;
  escrowId?: string;
  deadline?: number;
  seller?: string;
}

export interface TxReceipt {
  hash: string;
  type: TransactionType;
  network: Network;
  timestamp: TimestampMs;
  summary: string;
  status: TransactionStatus;
  /** Omitted until a ledger is known. */
  ledger?: number;
  /** Explorer URL derived from the receipt's network and hash. */
  explorerUrl: string;
  /** Optional public transaction fields for printable local audit receipts. */
  details?: TxReceiptDetails;
  /** Optional human-readable failure details; never store secrets here. */
  error?: string;
}

/** Data carried by a payment link. Parsing must validate all untrusted input. */
export interface InvoiceData {
  network: Network;
  destination: StellarPublicKey;
  asset: StellarAsset;
  amount?: DecimalAmount;
  /** Display-only description; it is not automatically a Stellar transaction memo. */
  description?: string;
  memo?: PaymentMemo;
}
