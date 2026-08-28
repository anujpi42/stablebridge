import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import type {
  ApiKey, ApiRequestLog, AuditEntry, Balance, Beneficiary, BulkBatch, BatchTemplate,
  ConsoleAlert, DocumentRequest, Environment, FxRate, Hold, NotificationPreference,
  Organisation, Payout, PayoutStatus, ReconItem, Report, ReportSchedule, Role,
  SavedView, ScreeningHit, Sender, SettlementBatch, StatementEntry, TeamMember,
  FeeReconLine, VirtualAccount, WebhookDelivery, WebhookEndpoint,
} from '../types';
import type { ChainLeg, CustodyWallet, OtcFill } from '../types/internal';
import { generateSeed, buildAlerts } from '../lib/seed';
import { topUpArchive } from '../lib/fx';
import type { TimeZoneMode } from '../lib/time';

// ─── State ───────────────────────────────────────────────────────────────────
export interface AppState {
  authenticated: boolean;
  /**
   * False until the localStorage read has run. Route guards must wait for this,
   * otherwise a hard load of a deep link (the shareable filter URLs in §6.3)
   * redirects to the landing page before the session is restored.
   */
  hydrated: boolean;
  /** Global sandbox/production switch — PRD §5. */
  environment: Environment;
  /** The signed-in user's role, used for gating. Switchable in the demo. */
  currentRole: Role;
  currentUserEmail: string;
  timezoneMode: TimeZoneMode;
  /** Identity fields revealed this session, for the logged-reveal rule (§6.8). */
  revealedSenders: string[];

  organisation: Organisation | null;
  senders: Sender[];
  beneficiaries: Beneficiary[];
  payouts: Payout[];
  fxArchive: FxRate[];
  balances: Balance[];
  virtualAccounts: VirtualAccount[];
  statement: StatementEntry[];
  batches: BulkBatch[];
  templates: BatchTemplate[];
  screeningHits: ScreeningHit[];
  documentRequests: DocumentRequest[];
  holds: Hold[];
  settlements: SettlementBatch[];
  reconItems: ReconItem[];
  feeRecon: FeeReconLine[];
  apiKeys: ApiKey[];
  webhookEndpoints: WebhookEndpoint[];
  webhookDeliveries: WebhookDelivery[];
  apiLogs: ApiRequestLog[];
  team: TeamMember[];
  audit: AuditEntry[];
  reports: Report[];
  schedules: ReportSchedule[];
  savedViews: SavedView[];
  notificationPrefs: NotificationPreference[];

  // Internal admin only — never read from src/pages/console/*.
  chainLegs: ChainLeg[];
  custodyWallets: CustodyWallet[];
  otcFills: OtcFill[];
}

const EMPTY: AppState = {
  authenticated: false,
  hydrated: false,
  environment: 'sandbox',
  currentRole: 'admin',
  currentUserEmail: 'anuj@pi42.com',
  timezoneMode: 'local',
  revealedSenders: [],
  organisation: null,
  senders: [], beneficiaries: [], payouts: [], fxArchive: [], balances: [],
  virtualAccounts: [], statement: [], batches: [], templates: [],
  screeningHits: [], documentRequests: [], holds: [], settlements: [],
  reconItems: [], feeRecon: [], apiKeys: [], webhookEndpoints: [],
  webhookDeliveries: [], apiLogs: [], team: [], audit: [], reports: [],
  schedules: [], savedViews: [], notificationPrefs: [],
  chainLegs: [], custodyWallets: [], otcFills: [],
};

// ─── Actions ─────────────────────────────────────────────────────────────────
export type Action =
  | { type: 'BOOTSTRAP'; organisation?: Partial<Organisation> }
  | { type: 'LOAD'; state: AppState }
  | { type: 'HYDRATED' }
  | { type: 'SIGN_OUT' }
  | { type: 'SET_ENVIRONMENT'; environment: Environment }
  | { type: 'SET_ROLE'; role: Role }
  | { type: 'SET_TIMEZONE'; mode: TimeZoneMode }
  | { type: 'REVEAL_SENDER'; senderId: string }
  | { type: 'UPDATE_ORG'; patch: Partial<Organisation> }
  | { type: 'ADD_PAYOUT'; payout: Payout }
  | { type: 'UPDATE_PAYOUT'; id: string; patch: Partial<Payout> }
  /** Advance a payout and append the matching customer-visible timeline event. */
  | {
      type: 'ADVANCE_PAYOUT';
      id: string;
      status: PayoutStatus;
      note: string;
      externalRef?: string;
      externalRefLabel?: string;
      utr?: string;
      inboundRef?: string;
    }
  | { type: 'ADD_SENDER'; sender: Sender }
  | { type: 'UPDATE_SENDER'; id: string; patch: Partial<Sender> }
  | { type: 'ADD_BENEFICIARY'; beneficiary: Beneficiary }
  | { type: 'UPDATE_BENEFICIARY'; id: string; patch: Partial<Beneficiary>; changedBy?: string }
  | { type: 'SOFT_DELETE_BENEFICIARY'; id: string }
  | { type: 'ADD_BATCH'; batch: BulkBatch }
  | { type: 'UPDATE_BATCH'; id: string; patch: Partial<BulkBatch> }
  | { type: 'RESOLVE_HIT'; id: string; status: ScreeningHit['status']; reason: string; by: string }
  | { type: 'RELEASE_HOLD'; id: string; by: string; reason: string }
  | { type: 'SUBMIT_DOCUMENT_REQUEST'; id: string; uploads: DocumentRequest['uploads'] }
  | { type: 'MATCH_RECON_ITEM'; id: string; by: string }
  | { type: 'ADD_API_KEY'; key: ApiKey }
  | { type: 'REVOKE_API_KEY'; id: string }
  | { type: 'UPSERT_WEBHOOK_ENDPOINT'; endpoint: WebhookEndpoint }
  | { type: 'ADD_WEBHOOK_DELIVERY'; delivery: WebhookDelivery }
  | { type: 'ADD_API_LOG'; log: ApiRequestLog }
  | { type: 'ADD_TEAM_MEMBER'; member: TeamMember }
  | { type: 'UPDATE_TEAM_MEMBER'; id: string; patch: Partial<TeamMember> }
  | { type: 'REMOVE_TEAM_MEMBER'; id: string }
  | { type: 'ADD_REPORT'; report: Report }
  | { type: 'UPDATE_REPORT'; id: string; patch: Partial<Report> }
  | { type: 'UPSERT_SCHEDULE'; schedule: ReportSchedule }
  | { type: 'REMOVE_SCHEDULE'; id: string }
  | { type: 'ADD_SAVED_VIEW'; view: SavedView }
  | { type: 'REMOVE_SAVED_VIEW'; id: string }
  | { type: 'SET_NOTIFICATION_PREFS'; prefs: NotificationPreference[] }
  | { type: 'ADD_AUDIT'; entry: AuditEntry }
  | { type: 'ADJUST_BALANCE'; currency: Balance['currency']; delta: Partial<Balance> };

// ─── Reducer ─────────────────────────────────────────────────────────────────
function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'BOOTSTRAP': {
      const seed = generateSeed();
      return {
        ...EMPTY,
        ...seed,
        organisation: { ...seed.organisation, ...action.organisation },
        authenticated: true,
        hydrated: true,
        environment: 'sandbox',
        currentRole: 'admin',
        currentUserEmail: 'anuj@pi42.com',
        timezoneMode: 'local',
        revealedSenders: [],
      };
    }

    case 'LOAD':
      return {
        ...EMPTY,
        ...action.state,
        // A persisted archive stops at the day it was seeded. Without topping
        // it up, the first midnight after signup leaves `todaysRate` undefined
        // and payout creation dies for every returning user.
        fxArchive: topUpArchive(action.state.fxArchive ?? []),
        hydrated: true,
      };

    case 'HYDRATED':
      return { ...state, hydrated: true };

    case 'SIGN_OUT':
      return { ...EMPTY, hydrated: true };

    case 'SET_ENVIRONMENT':
      return { ...state, environment: action.environment };

    case 'SET_ROLE':
      return { ...state, currentRole: action.role };

    case 'SET_TIMEZONE':
      return { ...state, timezoneMode: action.mode };

    case 'REVEAL_SENDER':
      return state.revealedSenders.includes(action.senderId)
        ? state
        : { ...state, revealedSenders: [...state.revealedSenders, action.senderId] };

    case 'UPDATE_ORG':
      return {
        ...state,
        organisation: state.organisation ? { ...state.organisation, ...action.patch } : null,
      };

    case 'ADD_PAYOUT':
      return { ...state, payouts: [action.payout, ...state.payouts] };

    case 'UPDATE_PAYOUT':
      return {
        ...state,
        payouts: state.payouts.map((p) => (p.id === action.id ? { ...p, ...action.patch } : p)),
      };

    case 'ADVANCE_PAYOUT': {
      const at = new Date().toISOString();
      return {
        ...state,
        payouts: state.payouts.map((p) => {
          if (p.id !== action.id) return p;
          return {
            ...p,
            status: action.status,
            updatedAt: at,
            ...(action.utr ? { utr: action.utr } : {}),
            ...(action.inboundRef ? { inboundRef: action.inboundRef } : {}),
            timeline: [
              ...p.timeline,
              {
                id: `tl_${action.status}_${Date.now()}`,
                status: action.status,
                at,
                actor: 'system' as const,
                note: action.note,
                externalRef: action.externalRef,
                externalRefLabel: action.externalRefLabel,
              },
            ],
          };
        }),
      };
    }

    case 'ADD_SENDER':
      return { ...state, senders: [action.sender, ...state.senders] };

    case 'UPDATE_SENDER':
      return {
        ...state,
        senders: state.senders.map((s) => (s.id === action.id ? { ...s, ...action.patch } : s)),
      };

    case 'ADD_BENEFICIARY':
      return { ...state, beneficiaries: [action.beneficiary, ...state.beneficiaries] };

    case 'UPDATE_BENEFICIARY': {
      return {
        ...state,
        beneficiaries: state.beneficiaries.map((b) => {
          if (b.id !== action.id) return b;
          // PRD §6.7 — record what changed, when and who changed it.
          const tracked: (keyof Beneficiary)[] = ['name', 'accountNumber', 'ifsc', 'bankName'];
          const changes = tracked
            .filter((f) => action.patch[f] !== undefined && action.patch[f] !== b[f])
            .map((f) => ({
              id: `bch_${Date.now()}_${String(f)}`,
              at: new Date().toISOString(),
              by: action.changedBy ?? state.currentUserEmail,
              field: String(f),
              from: String(b[f] ?? ''),
              to: String(action.patch[f] ?? ''),
            }));
          return {
            ...b,
            ...action.patch,
            changeHistory: [...changes, ...b.changeHistory],
          };
        }),
      };
    }

    case 'SOFT_DELETE_BENEFICIARY':
      // Never hard-deleted — referenced by historical payouts.
      return {
        ...state,
        beneficiaries: state.beneficiaries.map((b) =>
          b.id === action.id ? { ...b, deletedAt: new Date().toISOString() } : b,
        ),
      };

    case 'ADD_BATCH':
      return { ...state, batches: [action.batch, ...state.batches] };

    case 'UPDATE_BATCH':
      return {
        ...state,
        batches: state.batches.map((b) => (b.id === action.id ? { ...b, ...action.patch } : b)),
      };

    case 'RESOLVE_HIT':
      return {
        ...state,
        screeningHits: state.screeningHits.map((h) =>
          h.id === action.id
            ? {
                ...h,
                status: action.status,
                resolvedAt: new Date().toISOString(),
                resolvedBy: action.by,
                resolutionReason: action.reason,
              }
            : h,
        ),
      };

    case 'RELEASE_HOLD': {
      const hold = state.holds.find((h) => h.id === action.id);
      return {
        ...state,
        holds: state.holds.map((h) =>
          h.id === action.id
            ? { ...h, releasedAt: new Date().toISOString(), releasedBy: action.by, releaseReason: action.reason }
            : h,
        ),
        payouts: hold
          ? state.payouts.map((p) =>
              p.id === hold.payoutId
                ? { ...p, status: 'processing' as PayoutStatus, holdIds: [], screeningStatus: 'cleared' }
                : p,
            )
          : state.payouts,
      };
    }

    case 'SUBMIT_DOCUMENT_REQUEST':
      return {
        ...state,
        documentRequests: state.documentRequests.map((r) =>
          r.id === action.id
            ? { ...r, status: 'submitted', submittedAt: new Date().toISOString(), uploads: [...r.uploads, ...action.uploads] }
            : r,
        ),
      };

    case 'MATCH_RECON_ITEM':
      return {
        ...state,
        reconItems: state.reconItems.map((i) =>
          i.id === action.id
            ? { ...i, status: 'manually_matched', matchedBy: action.by, matchedAt: new Date().toISOString() }
            : i,
        ),
      };

    case 'ADD_API_KEY':
      return { ...state, apiKeys: [action.key, ...state.apiKeys] };

    case 'REVOKE_API_KEY':
      return {
        ...state,
        apiKeys: state.apiKeys.map((k) =>
          k.id === action.id ? { ...k, revokedAt: new Date().toISOString() } : k,
        ),
      };

    case 'UPSERT_WEBHOOK_ENDPOINT': {
      const exists = state.webhookEndpoints.some((e) => e.id === action.endpoint.id);
      return {
        ...state,
        webhookEndpoints: exists
          ? state.webhookEndpoints.map((e) => (e.id === action.endpoint.id ? action.endpoint : e))
          : [...state.webhookEndpoints, action.endpoint],
      };
    }

    case 'ADD_WEBHOOK_DELIVERY':
      return {
        ...state,
        webhookDeliveries: [action.delivery, ...state.webhookDeliveries].slice(0, 200),
      };

    case 'ADD_API_LOG':
      return { ...state, apiLogs: [action.log, ...state.apiLogs].slice(0, 200) };

    case 'ADD_TEAM_MEMBER':
      return { ...state, team: [...state.team, action.member] };

    case 'UPDATE_TEAM_MEMBER':
      return {
        ...state,
        team: state.team.map((m) => (m.id === action.id ? { ...m, ...action.patch } : m)),
      };

    case 'REMOVE_TEAM_MEMBER':
      return { ...state, team: state.team.filter((m) => m.id !== action.id) };

    case 'ADD_REPORT':
      return { ...state, reports: [action.report, ...state.reports] };

    case 'UPDATE_REPORT':
      return {
        ...state,
        reports: state.reports.map((r) => (r.id === action.id ? { ...r, ...action.patch } : r)),
      };

    case 'UPSERT_SCHEDULE': {
      const exists = state.schedules.some((s) => s.id === action.schedule.id);
      return {
        ...state,
        schedules: exists
          ? state.schedules.map((s) => (s.id === action.schedule.id ? action.schedule : s))
          : [...state.schedules, action.schedule],
      };
    }

    case 'REMOVE_SCHEDULE':
      return { ...state, schedules: state.schedules.filter((s) => s.id !== action.id) };

    case 'ADD_SAVED_VIEW':
      return { ...state, savedViews: [...state.savedViews, action.view] };

    case 'REMOVE_SAVED_VIEW':
      return { ...state, savedViews: state.savedViews.filter((v) => v.id !== action.id) };

    case 'SET_NOTIFICATION_PREFS':
      return { ...state, notificationPrefs: action.prefs };

    case 'ADD_AUDIT':
      return { ...state, audit: [action.entry, ...state.audit] };

    case 'ADJUST_BALANCE':
      return {
        ...state,
        balances: state.balances.map((b) =>
          b.currency === action.currency ? { ...b, ...action.delta } : b,
        ),
      };

    default:
      return state;
  }
}

// ─── Context ─────────────────────────────────────────────────────────────────
interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  alerts: ConsoleAlert[];
  /** Beneficiaries excluding soft-deleted, the default everywhere. */
  activeBeneficiaries: Beneficiary[];
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const STORAGE_KEY = 'pi42_console_state';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, EMPTY);

  // Restore once on mount.
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      dispatch({ type: 'HYDRATED' });
      return;
    }
    try {
      const parsed = JSON.parse(saved) as AppState;
      if (parsed.authenticated && parsed.organisation) {
        dispatch({ type: 'LOAD', state: parsed });
      } else {
        dispatch({ type: 'HYDRATED' });
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      dispatch({ type: 'HYDRATED' });
    }
  }, []);

  useEffect(() => {
    if (state.authenticated) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Quota exceeded — the demo still works from memory.
      }
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [state]);

  const alerts = useMemo(
    () =>
      state.organisation
        ? buildAlerts(
            state.payouts,
            state.screeningHits,
            state.documentRequests,
            state.balances,
            state.organisation,
          )
        : [],
    [state.payouts, state.screeningHits, state.documentRequests, state.balances, state.organisation],
  );

  const activeBeneficiaries = useMemo(
    () => state.beneficiaries.filter((b) => !b.deletedAt),
    [state.beneficiaries],
  );

  const value = useMemo(
    () => ({ state, dispatch, alerts, activeBeneficiaries }),
    [state, alerts, activeBeneficiaries],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

/** Convenience for writing an audit entry with the current actor and env. */
export function auditEntry(
  state: AppState,
  action: string,
  category: AuditEntry['category'],
  entityType: string,
  entityId: string,
  description: string,
  before?: AuditEntry['before'],
  after?: AuditEntry['after'],
): AuditEntry {
  return {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    action,
    category,
    actor: state.currentUserEmail,
    actorRole: state.currentRole,
    entityType,
    entityId,
    description,
    before,
    after,
    ipAddress: '103.21.45.67',
    environment: state.environment,
    at: new Date().toISOString(),
  };
}
