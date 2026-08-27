import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Building2, CalendarCheck, Code2, FileText, Layers, Lock, Menu,
  ScrollText, Users, X, Zap,
} from 'lucide-react';

export default function Landing() {
  const [menuOpen, setMenuOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-white">
      {/* ── Nav ────────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center">
              <span className="text-white font-bold text-[13px]">π</span>
            </div>
            <div>
              <div className="text-brand-900 font-bold text-[15px] leading-none">Pi42</div>
              <div className="text-slate-400 text-[10px] tracking-wide uppercase mt-0.5">Cross-border</div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600">
            <a href="#how" className="hover:text-brand-900">How it works</a>
            <a href="#console" className="hover:text-brand-900">Console</a>
            <a href="#rates" className="hover:text-brand-900">Rates</a>
            <a href="#developers" className="hover:text-brand-900">Developers</a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link to="/signup" className="text-sm text-slate-600 hover:text-brand-900 font-medium">Sign in</Link>
            <Link to="/signup" className="btn-primary text-sm py-2 px-4">Start in sandbox</Link>
          </div>

          <button className="md:hidden text-slate-600" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-slate-200 px-6 py-4 space-y-3">
            <a href="#how" className="block text-sm text-slate-600">How it works</a>
            <a href="#console" className="block text-sm text-slate-600">Console</a>
            <a href="#rates" className="block text-sm text-slate-600">Rates</a>
            <a href="#developers" className="block text-sm text-slate-600">Developers</a>
            <Link to="/signup" className="btn-primary text-sm py-2 px-4 inline-block w-full text-center">
              Start in sandbox
            </Link>
          </div>
        )}
      </header>

      {/* ── Hero ───────────────────────────────────────────────────────────── */}
      <section className="bg-brand-900 text-white">
        <div className="max-w-6xl mx-auto px-6 py-20 md:py-28">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-semibold mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
            US → India · UAE → India
          </p>

          <h1 className="text-4xl md:text-6xl font-bold leading-[1.08] mb-6 max-w-3xl tracking-tight">
            Inward payouts to India, with a rate your finance team can still defend in six months.
          </h1>

          <p className="text-lg text-brand-100 max-w-2xl mb-9 leading-relaxed">
            Infrastructure for remittance operators, payroll providers and B2B platforms. Your senders push USD or
            AED into a virtual account; your beneficiaries receive INR over IMPS, NEFT or RTGS. One published rate
            per business day, one API, one Console.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-400 text-white font-semibold px-6 py-3 rounded-lg transition-colors"
            >
              Start in sandbox <ArrowRight size={17} />
            </Link>
            <a
              href="#how"
              className="inline-flex items-center gap-2 border border-white/20 hover:bg-white/10 font-semibold px-6 py-3 rounded-lg transition-colors"
            >
              See how it works
            </a>
          </div>

          <p className="text-sm text-brand-300 mt-6">
            Sandbox keys in under five minutes. KYB runs in parallel — your engineers never wait on legal.
          </p>
        </div>
      </section>

      {/* ── Differentiator ─────────────────────────────────────────────────── */}
      <section id="rates" className="border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-16 md:py-20">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl font-bold text-slate-900 mb-4 tracking-tight">
                One rate per business day. Published, dated, and never edited.
              </h2>
              <p className="text-slate-600 leading-relaxed mb-4">
                We own the INR payout leg, so we can commit to a firm daily rate instead of an intraday quote with a
                countdown timer. There is no re-quote and no expiry — the number your approver signs off on is the
                number that executes.
              </p>
              <p className="text-slate-600 leading-relaxed mb-6">
                Every published rate is retained permanently, one row per corridor per business day, including days
                the markets were closed. A correction is a new entry carrying a supersession note, never an edit in
                place. That is what makes the archive defensible to an auditor months later.
              </p>
              <ul className="space-y-2.5">
                {[
                  'Mid-market reference shown alongside ours, with the spread stated',
                  'Every archive row links to the payouts priced at that rate',
                  'Exportable to CSV or XLSX for any date range',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CalendarCheck size={16} className="text-teal-600 flex-shrink-0 mt-0.5" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 shadow-card p-6 bg-white">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Today's rate</span>
                <span className="text-xs text-slate-400">US → IN</span>
              </div>
              <p className="text-4xl font-bold text-slate-900 tabular-nums">₹88.1043</p>
              <p className="text-sm text-slate-500 mt-1">per 1 USD · 27 March 2026</p>
              <dl className="mt-5 pt-5 border-t border-slate-100 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Mid-market</dt>
                  <dd className="font-mono text-slate-800">₹88.4200</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Our spread</dt>
                  <dd className="font-mono font-semibold text-slate-900">0.36%</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Cut-off</dt>
                  <dd className="text-slate-800">5pm New York time</dd>
                </div>
              </dl>
              <p className="text-[11px] text-slate-400 mt-5 leading-relaxed">
                Confirm after the cut-off and we pause and show you tomorrow's rate for an explicit acknowledgement.
                We never silently reprice.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── How it works ───────────────────────────────────────────────────── */}
      <section id="how" className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-16 md:py-20">
          <h2 className="text-3xl font-bold text-slate-900 mb-3 tracking-tight">How a payout moves</h2>
          <p className="text-slate-600 mb-10 max-w-2xl">
            Five states, the same words in the Console, the API and every webhook. Given a payout ID, you and your
            end user see the money in and the money out, each with a timestamp and an external reference.
          </p>

          <div className="grid md:grid-cols-5 gap-4">
            {[
              { t: 'Awaiting funds', d: 'Your sender is issued a virtual account and pushes into it. We never pull from a consumer account.' },
              { t: 'Funds received', d: 'Confirmed in the virtual account, with the inbound credit reference on the record.' },
              { t: 'Processing', d: 'Settlement underway.' },
              { t: 'Disbursing', d: 'INR instruction issued to the beneficiary bank over IMPS, NEFT or RTGS.' },
              { t: 'Paid', d: 'Credited, with the UTR shown prominently — the first thing an Indian bank asks for.' },
            ].map((s, i) => (
              <div key={s.t} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="w-7 h-7 rounded-full bg-brand-900 text-white text-xs font-bold flex items-center justify-center mb-3">
                  {i + 1}
                </div>
                <h3 className="text-sm font-bold text-slate-900 mb-1.5">{s.t}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-700">
              <strong className="text-slate-900">Because collection is push-only</strong>, there is no pull-return
              risk window and no provisional-credit state to model. Funds are either received in the virtual account
              or they are not — which removes an entire class of ambiguity from your reconciliation.
            </p>
          </div>
        </div>
      </section>

      {/* ── Console ────────────────────────────────────────────────────────── */}
      <section id="console" className="border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-16 md:py-20">
          <h2 className="text-3xl font-bold text-slate-900 mb-3 tracking-tight">Built for the people who run it</h2>
          <p className="text-slate-600 mb-10 max-w-2xl">
            An ops lead lives in the payouts table all day. A finance controller uses it hard for three days a month.
            Both are first-class.
          </p>

          <div className="grid md:grid-cols-3 gap-5">
            {[
              { icon: <Layers size={18} />, t: 'Payouts, dense and filterable', d: 'Configurable columns, saved views, and filters encoded in the URL so a filtered view pastes into Slack as a link.' },
              { icon: <Users size={18} />, t: 'Bulk that is genuinely bulk', d: 'Fix validation errors inline instead of re-uploading. Duplicate detection against recent batches catches a double payroll run.' },
              { icon: <Lock size={18} />, t: 'Maker-checker', d: 'Above your threshold, the person who uploads cannot approve. Approval requires re-authentication.' },
              { icon: <Building2 size={18} />, t: 'Beneficiaries, verified', d: 'IFSC lookup fills the bank and branch; penny-drop reads back the name the bank actually holds.' },
              { icon: <ScrollText size={18} />, t: 'Compliance in the product', d: 'Screening hits, document requests and holds are resolved in the Console, not over email.' },
              { icon: <FileText size={18} />, t: 'Reconciliation for month end', d: 'Settlement batches, unmatched items with suggested matches, and what we charged against what we contracted.' },
            ].map((f) => (
              <div key={f.t} className="rounded-xl border border-slate-200 p-5">
                <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center mb-3">
                  {f.icon}
                </div>
                <h3 className="text-sm font-bold text-slate-900 mb-1.5">{f.t}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Developers ─────────────────────────────────────────────────────── */}
      <section id="developers" className="bg-slate-900 text-white">
        <div className="max-w-6xl mx-auto px-6 py-16 md:py-20">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl font-bold mb-4 tracking-tight">The API and the Console are the same product</h2>
              <p className="text-slate-300 leading-relaxed mb-6">
                Anything you can do in the UI, you can do via the API — and the Console shows you the call it just
                made. Every webhook we attempted is in the event log with its payload, its response code and a
                replay button.
              </p>
              <ul className="space-y-2.5 mb-7">
                {[
                  'Sandbox controls that force a payout into any state, deterministically',
                  'Simulate a bank rejection, a partial funding, an over-funding',
                  'API request log with request and response bodies',
                  'Every error carries a support reference that maps to our logs',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-sm text-slate-300">
                    <Code2 size={15} className="text-teal-400 flex-shrink-0 mt-0.5" />
                    {t}
                  </li>
                ))}
              </ul>
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-400 text-white font-semibold px-5 py-2.5 rounded-lg transition-colors text-sm"
              >
                Get sandbox keys <ArrowRight size={15} />
              </Link>
            </div>

            <div className="rounded-xl bg-slate-950 border border-slate-800 p-5 overflow-x-auto">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-3">
                POST /v1/payouts
              </p>
              <pre className="text-[11px] leading-relaxed font-mono text-slate-300">
{`{
  "corridor": "US_IN",
  "type": "third_party",
  "sender_id": "snd_001",
  "beneficiary_id": "ben_001",
  "send_amount": 2400.00,
  "send_currency": "USD",
  "declared_relationship": "Mother",
  "reference": "NB-PAY-3391"
}`}
              </pre>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mt-5 mb-3">
                201 Created
              </p>
              <pre className="text-[11px] leading-relaxed font-mono text-emerald-300">
{`{
  "id": "po_7F3K2QD9",
  "status": "created",
  "amounts": {
    "send_amount": 2400.00,
    "pi42_fee": 11.10,
    "net_inr": 210284.55
  },
  "fx": {
    "rate": 88.1043,
    "rate_date": "2026-03-27"
  },
  "rail": "RTGS",
  "utr": null
}`}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* ── Honest note ────────────────────────────────────────────────────── */}
      <section className="border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-6 py-14">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
            <h3 className="text-base font-bold text-amber-900 mb-2">Pi42 does not issue FIRC or FIRA</h3>
            <p className="text-sm text-amber-900 leading-relaxed">
              We state this plainly and up front rather than letting you discover it at the worst possible moment. If
              your beneficiary needs documentary evidence of an inward receipt, that is a conversation with their own
              banker. Everything else — the rate applied and its date, the fee breakdown, the UTR, the full statement
              and reconciliation pack — is in the Console and exportable.
            </p>
          </div>
        </div>
      </section>

      {/* ── CTA ────────────────────────────────────────────────────────────── */}
      <section className="bg-brand-900 text-white">
        <div className="max-w-3xl mx-auto px-6 py-16 text-center">
          <h2 className="text-3xl font-bold mb-3 tracking-tight">From signed contract to first live payout</h2>
          <p className="text-brand-200 mb-8">
            Without a human at Pi42 touching a screen on your behalf.
          </p>
          <Link
            to="/signup"
            className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-400 text-white font-semibold px-7 py-3.5 rounded-lg transition-colors"
          >
            <Zap size={17} /> Start in sandbox
          </Link>
        </div>
      </section>

      <footer className="bg-slate-950 text-slate-400 py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs">
          <span>Pi42 Cross-Border · Console prototype</span>
          <span>US → India · UAE → India · Inward only</span>
        </div>
      </footer>
    </div>
  );
}
