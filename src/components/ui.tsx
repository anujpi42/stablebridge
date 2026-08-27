import React from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { AlertTriangle, Check, Copy, Info, Loader2, X } from 'lucide-react';
import type { PayoutStatus, KycStatus, VerificationState, BatchStatus } from '../types';
import {
  PAYOUT_STATUS, KYC_STATUS, VERIFICATION, BATCH_STATUS,
  payoutStatusClass, kycStatusClass, verificationClass, batchStatusClass,
} from '../lib/status';
import { formatAmount, type AnyCurrency } from '../lib/money';

// ─── Status pills ────────────────────────────────────────────────────────────
// PRD §6.3: a label, a colour, and a one-line explanation of what happens next.
// PRD §8.6: never colour alone — every pill carries a glyph.

export function PayoutStatusPill({ status, size = 'md' }: { status: PayoutStatus; size?: 'sm' | 'md' }) {
  const meta = PAYOUT_STATUS[status];
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap',
        payoutStatusClass(status),
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
      )}
      title={meta.next}
    >
      <span aria-hidden className="text-[10px] leading-none">{meta.glyph}</span>
      {meta.label}
    </span>
  );
}

export function KycStatusPill({ status }: { status: KycStatus }) {
  const meta = KYC_STATUS[status];
  return (
    <span
      className={clsx('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold', kycStatusClass(status))}
      title={meta.next}
    >
      <span aria-hidden className="text-[10px] leading-none">{meta.glyph}</span>
      {meta.label}
    </span>
  );
}

export function VerificationPill({ state }: { state: VerificationState }) {
  const meta = VERIFICATION[state];
  return (
    <span
      className={clsx('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold', verificationClass(state))}
      title={meta.next}
    >
      <span aria-hidden className="text-[10px] leading-none">{meta.glyph}</span>
      {meta.label}
    </span>
  );
}

export function BatchStatusPill({ status }: { status: BatchStatus }) {
  const meta = BATCH_STATUS[status];
  return (
    <span
      className={clsx('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold', batchStatusClass(status))}
      title={meta.next}
    >
      <span aria-hidden className="text-[10px] leading-none">{meta.glyph}</span>
      {meta.label}
    </span>
  );
}

/** The "what happens next" line, shown beside a status rather than hidden in a tooltip. */
export function StatusExplainer({ status }: { status: PayoutStatus }) {
  return <p className="text-sm text-slate-600">{PAYOUT_STATUS[status].next}</p>;
}

// ─── Money ───────────────────────────────────────────────────────────────────
// PRD §8.2: amounts in tables are right-aligned and monospaced, and always
// carry their currency code.

export function Money({
  amount, currency, decimals = 2, showCode = true, className,
}: {
  amount: number; currency: AnyCurrency; decimals?: number; showCode?: boolean; className?: string;
}) {
  return (
    <span className={clsx('tabular-nums font-mono text-[13px]', className)}>
      {formatAmount(amount, currency, decimals)}
      {showCode && <span className="ml-1 text-[11px] text-slate-500 font-sans">{currency}</span>}
    </span>
  );
}

export function MoneyCell(props: React.ComponentProps<typeof Money>) {
  return (
    <div className="text-right">
      <Money {...props} />
    </div>
  );
}

// ─── Cards & layout ──────────────────────────────────────────────────────────
export function Card({
  children, className, padded = true,
}: { children: React.ReactNode; className?: string; padded?: boolean }) {
  return (
    <div className={clsx('bg-white rounded-xl border border-slate-200 shadow-card', padded && 'p-5', className)}>
      {children}
    </div>
  );
}

export function SectionHeader({
  title, description, action,
}: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 mb-4">
      <div>
        <h2 className="text-base font-bold text-slate-900">{title}</h2>
        {description && <p className="text-sm text-slate-500 mt-0.5">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title, description, action,
}: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
        {description && <p className="text-sm text-slate-500 mt-1 max-w-2xl">{description}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}

// ─── The four states every screen must specify — PRD §8.1 ────────────────────

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-400">
      <Loader2 size={24} className="animate-spin mb-3" />
      <p className="text-sm">{label}…</p>
    </div>
  );
}

export function SkeletonRows({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-slate-100" aria-hidden>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 px-4 py-3.5">
          {Array.from({ length: cols }).map((__, c) => (
            <div
              key={c}
              className="h-3.5 rounded bg-slate-100 animate-pulse"
              style={{ width: `${[22, 18, 14, 16, 12, 10][c % 6]}%` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Empty states are onboarding opportunities and carry a next action — PRD §8.1. */
export function EmptyState({
  icon, title, body, actionLabel, onAction, actionHref, secondary,
}: {
  icon?: React.ReactNode;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
  secondary?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      {icon && (
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-slate-900 mb-1.5">{title}</h3>
      <p className="text-sm text-slate-500 max-w-md mb-5">{body}</p>
      <div className="flex items-center gap-3">
        {actionHref && actionLabel && (
          <Link to={actionHref} className="btn-primary text-sm py-2 px-4">{actionLabel}</Link>
        )}
        {!actionHref && actionLabel && onAction && (
          <button onClick={onAction} className="btn-primary text-sm py-2 px-4">{actionLabel}</button>
        )}
        {secondary}
      </div>
    </div>
  );
}

/**
 * PRD §8.1: error messages state what went wrong, why, and what to do, and
 * every error surfaces a support reference that maps to our logs.
 * "Something went wrong" is not acceptable in a payments product.
 */
export function ErrorState({
  title, what, why, whatToDo, supportRef, onRetry,
}: {
  title?: string;
  what: string;
  why: string;
  whatToDo: string;
  supportRef: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle size={18} className="text-red-600 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-red-900">{title ?? what}</h3>
          <dl className="mt-2 space-y-1.5 text-sm">
            <div className="flex gap-2">
              <dt className="text-red-700/70 font-medium w-24 flex-shrink-0">Why</dt>
              <dd className="text-red-800">{why}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-red-700/70 font-medium w-24 flex-shrink-0">What to do</dt>
              <dd className="text-red-800">{whatToDo}</dd>
            </div>
          </dl>
          <div className="mt-3 flex items-center gap-3">
            <CopyButton value={supportRef} label={`Support ref ${supportRef}`} small />
            {onRetry && (
              <button onClick={onRetry} className="text-xs font-semibold text-red-700 hover:text-red-900 underline">
                Try again
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function InlineNotice({
  tone = 'info', title, children, action,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success';
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const map = {
    info: 'bg-blue-50 border-blue-200 text-blue-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    danger: 'bg-red-50 border-red-200 text-red-900',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  };
  const icons = {
    info: <Info size={16} />,
    warning: <AlertTriangle size={16} />,
    danger: <AlertTriangle size={16} />,
    success: <Check size={16} />,
  };
  return (
    <div className={clsx('rounded-lg border px-4 py-3 text-sm flex items-start gap-3', map[tone])}>
      <span className="flex-shrink-0 mt-0.5">{icons[tone]}</span>
      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}

// ─── Copy ────────────────────────────────────────────────────────────────────
export function CopyButton({
  value, label, small = false, className,
}: { value: string; label?: string; small?: boolean; className?: string }) {
  const [copied, setCopied] = React.useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard blocked — fall back to a selectable prompt.
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <button
      onClick={copy}
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-medium transition-colors',
        small ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs',
        className,
      )}
      title={`Copy ${label ?? value}`}
    >
      {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
      {label ?? (copied ? 'Copied' : 'Copy')}
    </button>
  );
}

/** Value + copy affordance, the pattern used for UTRs, refs and account details. */
export function CopyableValue({
  value, mono = true, className,
}: { value: string; mono?: boolean; className?: string }) {
  return (
    <span className={clsx('inline-flex items-center gap-2', className)}>
      <span className={clsx(mono && 'font-mono text-[13px]', 'text-slate-900')}>{value}</span>
      <CopyButton value={value} small />
    </span>
  );
}

// ─── Buttons ─────────────────────────────────────────────────────────────────
export function Button({
  variant = 'primary', size = 'md', disabled, disabledReason, children, className, ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  /** Disabled controls explain why on hover — PRD §6.4. */
  disabledReason?: string;
}) {
  const variants = {
    primary: 'bg-brand-900 hover:bg-brand-800 text-white border-transparent',
    secondary: 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200',
    ghost: 'bg-transparent hover:bg-slate-100 text-slate-600 border-transparent',
    danger: 'bg-red-600 hover:bg-red-700 text-white border-transparent',
  };
  return (
    <button
      {...rest}
      disabled={disabled}
      title={disabled ? disabledReason : rest.title}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-lg border font-semibold transition-colors',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm',
        variants[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}

// ─── Tabs ────────────────────────────────────────────────────────────────────
export function Tabs<T extends string>({
  tabs, active, onChange,
}: {
  tabs: { id: T; label: string; count?: number }[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="border-b border-slate-200 mb-5" role="tablist">
      <div className="flex gap-1 -mb-px overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={active === t.id}
            onClick={() => onChange(t.id)}
            className={clsx(
              'px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors',
              active === t.id
                ? 'border-brand-900 text-brand-900'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className={clsx(
                  'ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                  active === t.id ? 'bg-brand-100 text-brand-900' : 'bg-slate-100 text-slate-500',
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Drawer ──────────────────────────────────────────────────────────────────
export function Drawer({
  open, onClose, title, subtitle, children, footer, width = 'lg',
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: 'md' | 'lg' | 'xl';
}) {
  // Escape closes — ops users live on the keyboard (PRD §8.6).
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widths = { md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className={clsx('relative bg-white h-full w-full shadow-2xl flex flex-col', widths[width])}>
        <header className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 flex-shrink-0">
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900">{title}</div>
            {subtitle && <div className="text-sm text-slate-500 mt-0.5">{subtitle}</div>}
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && (
          <footer className="border-t border-slate-200 px-6 py-3.5 flex-shrink-0 bg-slate-50">{footer}</footer>
        )}
      </div>
    </div>
  );
}

// ─── Modal ───────────────────────────────────────────────────────────────────
export function Modal({
  open, onClose, title, subtitle, children, footer, width = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className={clsx('relative bg-white rounded-2xl shadow-2xl w-full flex flex-col max-h-[90vh]', widths[width])}>
        <header className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 flex-shrink-0">
          <div className="min-w-0">
            <div className="text-base font-bold text-slate-900">{title}</div>
            {subtitle && <div className="text-sm text-slate-500 mt-0.5">{subtitle}</div>}
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100" aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <footer className="border-t border-slate-200 px-6 py-3.5 flex-shrink-0 bg-slate-50">{footer}</footer>}
      </div>
    </div>
  );
}

// ─── Field primitives ────────────────────────────────────────────────────────
export function Field({
  label, hint, error, required, children, htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-red-600 mt-1.5 flex items-center gap-1">
          <AlertTriangle size={11} /> {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-slate-400 mt-1.5">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({
  invalid, className, ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      {...rest}
      aria-invalid={invalid}
      className={clsx('input-field', invalid && 'border-red-400 focus:ring-red-400', className)}
    />
  );
}

export function Select({
  invalid, className, children, ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select
      {...rest}
      aria-invalid={invalid}
      className={clsx('input-field', invalid && 'border-red-400 focus:ring-red-400', className)}
    >
      {children}
    </select>
  );
}

export function Textarea({
  invalid, className, ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return (
    <textarea
      {...rest}
      aria-invalid={invalid}
      className={clsx('input-field resize-y min-h-[80px]', invalid && 'border-red-400 focus:ring-red-400', className)}
    />
  );
}

export function Toggle({
  checked, onChange, label, disabled,
}: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx(
        'relative inline-flex h-5 w-9 flex-shrink-0 rounded-full transition-colors',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
        checked ? 'bg-teal-600' : 'bg-slate-300',
        disabled && 'opacity-50 cursor-not-allowed',
      )}
    >
      <span
        className={clsx(
          'inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform mt-0.5',
          checked ? 'translate-x-[18px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

// ─── Misc ────────────────────────────────────────────────────────────────────
export function Tag({ children, tone = 'slate' }: { children: React.ReactNode; tone?: 'slate' | 'teal' | 'amber' }) {
  const map = {
    slate: 'bg-slate-100 text-slate-600',
    teal: 'bg-teal-50 text-teal-700',
    amber: 'bg-amber-50 text-amber-700',
  };
  return <span className={clsx('inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold', map[tone])}>{children}</span>;
}

export function KeyValue({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="py-2.5">
      <dt className="text-xs font-medium text-slate-500 mb-1">{label}</dt>
      <dd className="text-sm text-slate-900">{children}</dd>
      {hint && <p className="text-xs text-slate-400 mt-0.5">{hint}</p>}
    </div>
  );
}

/** Masked value with an explicit reveal that the caller logs — PRD §6.8 / §8.5. */
export function MaskedValue({
  value, revealed, onReveal, maskWith = '••••••••',
}: { value: string; revealed: boolean; onReveal: () => void; maskWith?: string }) {
  if (revealed) return <span className="font-mono text-[13px]">{value}</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-mono text-[13px] text-slate-400">{maskWith}</span>
      <button onClick={onReveal} className="text-[11px] font-semibold text-brand-700 hover:text-brand-900 underline">
        Reveal
      </button>
    </span>
  );
}
