export type ChainCheck = { state: 'checking' | 'confirmed' | 'failed' | 'not-found' | 'unavailable'; ledger?: number; createdAt?: string; detail?: string };
