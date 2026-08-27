// ─────────────────────────────────────────────────────────────────────────────
// INTERNAL ONLY — Pi42 ops.
//
// PRD G2: "The stablecoin leg and the OTC fill are internal-only and are never
// rendered in any customer-facing surface. Pi42 ops retain the full chain in an
// internal admin view for investigation."
//
// Nothing in this file may be imported by anything under `src/pages/console/`.
// The lint guard in `scripts/check-leak.mjs` enforces that.
// ─────────────────────────────────────────────────────────────────────────────

import type { Corridor, PayoutStatus } from './index';

export type ChainNetwork = 'TRX' | 'ETH' | 'BSC' | 'MATIC' | 'SOL' | 'BASE';
export type StableToken = 'USDT' | 'USDC';

/** The four stages the partner-facing `processing` status deliberately collapses. */
export type InternalStage =
  | 'fiat_received'
  | 'converting_to_stable'
  | 'pooled_us_entity'
  | 'transferred_to_india'
  | 'otc_liquidating'
  | 'otc_filled'
  | 'inr_instructed';

export const INTERNAL_STAGES: InternalStage[] = [
  'fiat_received',
  'converting_to_stable',
  'pooled_us_entity',
  'transferred_to_india',
  'otc_liquidating',
  'otc_filled',
  'inr_instructed',
];

export const INTERNAL_STAGE_LABELS: Record<InternalStage, string> = {
  fiat_received: 'Fiat received in virtual account',
  converting_to_stable: 'Converting to USDT at on-ramp',
  pooled_us_entity: 'Pooled into US entity wallet',
  transferred_to_india: 'Transferred to Pi42 India',
  otc_liquidating: 'Liquidating on OTC desk',
  otc_filled: 'OTC fill complete',
  inr_instructed: 'INR payment instruction issued',
};

/** Which partner-facing status each internal stage rolls up into. */
export const STAGE_TO_PUBLIC_STATUS: Record<InternalStage, PayoutStatus> = {
  fiat_received: 'funds_received',
  converting_to_stable: 'processing',
  pooled_us_entity: 'processing',
  transferred_to_india: 'processing',
  otc_liquidating: 'processing',
  otc_filled: 'processing',
  inr_instructed: 'disbursing',
};

export interface ChainLeg {
  payoutId: string;
  virtualAccountId: string;
  fiatInReference: string;
  fiatInAt: string;
  fiatAmount: number;

  token: StableToken;
  network: ChainNetwork;
  stableAmount: number;
  onRampConversionRate: number;

  usEntityWalletAddress: string;
  usEntityTxHash: string;
  indiaEntityWalletAddress: string;
  indiaTransferTxHash: string;
  transferConfirmations: number;

  otcFillId: string;
  otcFillRate: number;
  otcFilledAt?: string;
  otcCounterparty: string;

  inrInstructedAt?: string;
  stage: InternalStage;
  reconciliationRef: string;
}

export interface CustodyWallet {
  id: string;
  label: string;
  entity: 'pi42_us' | 'pi42_india';
  address: string;
  network: ChainNetwork;
  token: StableToken;
  balance: number;
  custodian: string;
  lastActivityAt: string;
}

export interface OtcFill {
  id: string;
  filledAt: string;
  corridor: Corridor;
  stableAmount: number;
  token: StableToken;
  inrAmount: number;
  fillRate: number;
  /** The published daily rate we quoted the partner, for spread analysis. */
  publishedRate: number;
  counterparty: string;
  payoutIds: string[];
}
