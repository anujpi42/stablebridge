let counter = 0;

function rand(len: number, alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789'): string {
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export function id(prefix: string): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${rand(4)}`;
}

/** Human-quotable payout reference, e.g. po_7F3K2QD9. */
export function payoutId(): string {
  return `po_${rand(8, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789')}`;
}

export function batchId(): string {
  return `bat_${rand(8, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789')}`;
}

export function apiKeySecret(env: 'sandbox' | 'production'): string {
  return `pi42_${env === 'sandbox' ? 'test' : 'live'}_sk_${rand(32)}`;
}

export function signingSecret(): string {
  return `whsec_${rand(40)}`;
}

/** Support reference surfaced on every error — PRD §8.1. */
export function supportRef(): string {
  return `SR-${rand(10, 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789')}`;
}

export function ipAddress(): string {
  return `${Math.floor(Math.random() * 200 + 20)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
}
