import type { ConsoleSection, Role } from '../types';

// PRD §6.14 — permissions matrix. In a real build this is enforced
// server-side; the Console mirrors it so disabled actions can explain why.

const MATRIX: Record<Role, ConsoleSection[]> = {
  admin: [
    'home', 'payouts', 'payouts.create', 'payouts.approve', 'beneficiaries',
    'senders', 'balances', 'fx', 'compliance', 'reconciliation', 'reports',
    'developers', 'settings', 'settings.team',
  ],
  operator: [
    'home', 'payouts', 'payouts.create', 'beneficiaries', 'senders',
    'balances', 'fx', 'reports', 'settings',
  ],
  approver: [
    'home', 'payouts', 'payouts.approve', 'beneficiaries', 'senders',
    'balances', 'fx', 'reports', 'settings',
  ],
  compliance: [
    'home', 'payouts', 'beneficiaries', 'senders', 'compliance', 'reports', 'settings',
  ],
  finance: [
    'home', 'payouts', 'beneficiaries', 'senders', 'balances', 'fx',
    'reconciliation', 'reports', 'settings',
  ],
  developer: ['home', 'payouts', 'developers', 'settings'],
  readonly: [
    'home', 'payouts', 'beneficiaries', 'senders', 'balances', 'fx',
    'reconciliation', 'reports', 'settings',
  ],
};

export function can(role: Role, section: ConsoleSection): boolean {
  return MATRIX[role].includes(section);
}

/** Why an action is unavailable — shown on hover over a disabled control. */
export function denialReason(role: Role, section: ConsoleSection): string {
  const label: Record<string, string> = {
    'payouts.create': 'create payouts',
    'payouts.approve': 'approve batches',
    compliance: 'access the Compliance Center',
    developers: 'manage API keys and webhooks',
    reconciliation: 'view reconciliation',
    'settings.team': 'manage the team',
  };
  return `Your role (${role}) cannot ${label[section] ?? 'access this'}. An Admin can change this in Settings → Team.`;
}

export const PERMISSION_ROWS: { section: ConsoleSection; label: string }[] = [
  { section: 'payouts', label: 'View payouts' },
  { section: 'payouts.create', label: 'Create payouts' },
  { section: 'payouts.approve', label: 'Approve batches' },
  { section: 'beneficiaries', label: 'Manage beneficiaries' },
  { section: 'senders', label: 'View senders and KYC' },
  { section: 'balances', label: 'Balances and treasury' },
  { section: 'fx', label: 'FX rates and archive' },
  { section: 'compliance', label: 'Compliance Center' },
  { section: 'reconciliation', label: 'Reconciliation' },
  { section: 'reports', label: 'Reports and exports' },
  { section: 'developers', label: 'API keys, webhooks, logs' },
  { section: 'settings.team', label: 'Team and roles' },
];

export const ALL_ROLES: Role[] = [
  'admin', 'operator', 'approver', 'compliance', 'finance', 'developer', 'readonly',
];
