import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Zap, Shield, Globe, CheckCircle2, ChevronRight,
  TrendingDown, Clock, DollarSign, Building2, BarChart3, Layers
} from 'lucide-react';

export default function Landing() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white">
      {/* NAVBAR */}
      <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-brand-900 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">SB</span>
              </div>
              <span className="text-brand-900 font-bold text-xl tracking-tight">StableBridge</span>
            </div>
            <div className="hidden md:flex items-center gap-8">
              <a href="#how-it-works" className="text-slate-600 hover:text-brand-900 text-sm font-medium transition-colors">How It Works</a>
              <a href="#features" className="text-slate-600 hover:text-brand-900 text-sm font-medium transition-colors">Features</a>
              <a href="#pricing" className="text-slate-600 hover:text-brand-900 text-sm font-medium transition-colors">Pricing</a>
              <a href="#" className="text-slate-600 hover:text-brand-900 text-sm font-medium transition-colors">Docs</a>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/onboarding" className="hidden md:inline-flex items-center gap-2 btn-primary text-sm py-2 px-4">
                Get Started <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="bg-gradient-to-b from-brand-900 via-brand-800 to-brand-700 text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-24 relative">
          {/* Background decoration */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -top-40 -right-40 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl" />
            <div className="absolute -bottom-20 -left-20 w-60 h-60 bg-brand-400/10 rounded-full blur-3xl" />
          </div>

          <div className="relative">
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-4 py-1.5 mb-8">
              <div className="w-2 h-2 bg-teal-400 rounded-full animate-pulse" />
              <span className="text-sm text-white/90 font-medium">FIU-IND Registered · B2B Off-Ramp Infrastructure</span>
            </div>

            <h1 className="text-5xl lg:text-6xl font-bold leading-tight mb-6 max-w-4xl">
              Move money to India in{' '}
              <span className="text-teal-400">minutes.</span>
              <br />Not days. Not weeks.
            </h1>

            <p className="text-xl text-white/75 max-w-2xl mb-10 leading-relaxed">
              StableBridge is the crypto off-ramp infrastructure that powers the next generation
              of cross-border payments. Stablecoins on the fast lane, INR in the recipient's
              bank account — with full FIRC documentation.
            </p>

            <div className="flex flex-wrap gap-4 mb-16">
              <Link to="/onboarding" className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-400 text-white font-semibold px-6 py-3 rounded-lg transition-colors text-base">
                Get Started as a Merchant <ArrowRight size={18} />
              </Link>
              <a href="#how-it-works" className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/30 text-white font-semibold px-6 py-3 rounded-lg transition-colors text-base">
                See How It Works <ChevronRight size={18} />
              </a>
            </div>

            {/* Stats bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 border-t border-white/20 pt-10">
              {[
                { value: '$130B+', label: 'India Remittance Market Annually' },
                { value: '<30s', label: 'Average Settlement Time' },
                { value: '0.5%', label: 'Platform Fee vs 6%+ SWIFT' },
                { value: 'FIU-IND', label: 'Registered & Compliant' },
              ].map(stat => (
                <div key={stat.value}>
                  <div className="text-2xl font-bold text-teal-400">{stat.value}</div>
                  <div className="text-sm text-white/60 mt-1">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* THE PROBLEM */}
      <section className="bg-slate-900 text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold mb-4">Why traditional cross-border payments are broken</h2>
            <p className="text-slate-400 text-lg max-w-2xl mx-auto">SWIFT transfers are slow, opaque, and extract billions from businesses and families every year.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: <TrendingDown className="text-red-400" size={28} />, title: '6.49% Average Fee', desc: 'The global average remittance fee according to World Bank 2025. A $500 transfer costs ~$31 in fees alone.', color: 'border-red-500/30 bg-red-500/5' },
              { icon: <Clock className="text-amber-400" size={28} />, title: '2–5 Business Days', desc: 'Money passes through 2–5 correspondent banks before reaching the recipient. No weekends, no holidays.', color: 'border-amber-500/30 bg-amber-500/5' },
              { icon: <Shield className="text-blue-400" size={28} />, title: 'No FIRC for Crypto', desc: 'Pure stablecoin transfers to India generate no FIRC, making them legally unusable for serious B2B transactions.', color: 'border-blue-500/30 bg-blue-500/5' },
            ].map(item => (
              <div key={item.title} className={`border rounded-xl p-6 ${item.color}`}>
                <div className="mb-4">{item.icon}</div>
                <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center p-6 bg-teal-500/10 border border-teal-500/30 rounded-xl max-w-3xl mx-auto">
            <p className="text-teal-300 font-medium text-base">
              StableBridge solution: The same $500 transfer via stablecoin rails costs <strong className="text-teal-400">$0.40–$2.50</strong> — a 50–75% reduction — with settlement in under 30 seconds and proper FIRC documentation.
            </p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <div className="inline-block bg-brand-50 text-brand-900 text-sm font-semibold px-4 py-1.5 rounded-full mb-4">The Stablecoin Sandwich Model</div>
            <h2 className="text-4xl font-bold text-slate-900 mb-4">How StableBridge works</h2>
            <p className="text-slate-600 text-lg max-w-2xl mx-auto">Stablecoins handle the fast international leg. Traditional banking handles the Indian last mile. The recipient never touches crypto.</p>
          </div>

          <div className="relative">
            {/* Connection line */}
            <div className="hidden lg:block absolute top-14 left-[12.5%] right-[12.5%] h-0.5 bg-gradient-to-r from-brand-200 via-teal-300 to-emerald-200" />

            <div className="grid lg:grid-cols-4 gap-6">
              {[
                { step: '01', icon: <Building2 size={24} />, title: 'Sender Initiates', desc: 'Your business or platform initiates a payment in USDT/USDC via StableBridge API or dashboard.', color: 'bg-brand-900', badge: 'Your Platform' },
                { step: '02', icon: <Layers size={24} />, title: 'Stablecoin Rail', desc: 'StableBridge converts to USDC/USDT and sends on-chain to the India wallet. Settlement in seconds, 24/7.', color: 'bg-teal-600', badge: 'Blockchain' },
                { step: '03', icon: <Zap size={24} />, title: 'StableBridge India', desc: 'INR payout is triggered from our Authorised Dealer bank account — even before on-chain settlement completes.', color: 'bg-brand-700', badge: 'StableBridge' },
                { step: '04', icon: <CheckCircle2 size={24} />, title: 'Recipient Gets INR', desc: 'Recipient receives INR directly to their bank account with proper FIRC documentation. FEMA compliant.', color: 'bg-emerald-600', badge: 'Bank Account' },
              ].map((step) => (
                <div key={step.step} className="relative">
                  <div className={`w-12 h-12 ${step.color} rounded-xl flex items-center justify-center text-white mb-4 shadow-lg`}>
                    {step.icon}
                  </div>
                  <div className="text-xs text-slate-400 font-semibold mb-1">STEP {step.step} · {step.badge}</div>
                  <h3 className="text-base font-bold text-slate-900 mb-2">{step.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-12 bg-amber-50 border border-amber-200 rounded-xl p-5 max-w-3xl mx-auto">
            <div className="flex items-start gap-3">
              <Shield className="text-amber-600 mt-0.5 flex-shrink-0" size={18} />
              <p className="text-sm text-amber-800">
                <strong>FIRC Generated:</strong> Every inward remittance through StableBridge generates a proper Foreign Inward Remittance Certificate via our Authorised Dealer bank partner — required for GST credits, export incentives, and FEMA compliance.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-slate-900 mb-4">Built for B2B2C scale</h2>
            <p className="text-slate-600 text-lg max-w-2xl mx-auto">Everything you need to offer fast, compliant cross-border off-ramping to your users.</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: <Zap className="text-teal-600" size={22} />, title: 'Instant IMPS/UPI Payout', desc: 'Sub-30 second INR settlement via IMPS and UPI rails. No banking hours, no NEFT delays for urgent transfers.' },
              { icon: <Shield className="text-brand-700" size={22} />, title: 'FIRC Documentation', desc: 'Every transfer generates proper Foreign Inward Remittance Certificates via our AD bank partnership. Audit-ready.' },
              { icon: <Globe className="text-blue-600" size={22} />, title: 'Multi-Network Support', desc: 'Accept USDT and USDC across TRX, BSC, ETH, MATIC, SOL, BASE, and more. Automatic network routing.' },
              { icon: <Layers className="text-purple-600" size={22} />, title: 'Pool Wallet Architecture', desc: 'Pre-funded pool eliminates per-transaction gas fees. Single bulk deposit covers all your user payouts.' },
              { icon: <BarChart3 className="text-amber-600" size={22} />, title: 'Real-Time Analytics', desc: 'Live transaction monitoring, volume dashboards, success rates, and settlement reporting via API.' },
              { icon: <CheckCircle2 className="text-emerald-600" size={22} />, title: 'Full KYC/AML Stack', desc: 'Integrated KYC sharing API, PAN/Aadhaar verification, NRI detection, and TDS auto-calculation.' },
              { icon: <DollarSign className="text-rose-600" size={22} />, title: 'Transparent Pricing', desc: 'No hidden fees. 0.3–0.8% platform fee depending on volume tier. Custom pricing for enterprise.' },
              { icon: <Building2 className="text-brand-600" size={22} />, title: 'Merchant Dashboard', desc: 'Full-featured partner portal: add customers, monitor transactions, manage API keys, configure webhooks.' },
              { icon: <TrendingDown className="text-green-600" size={22} />, title: 'FIU-IND Registered', desc: 'Fully compliant with PMLA requirements. AML/KYC reporting infrastructure built-in. Regulatory-grade operations.' },
            ].map(f => (
              <div key={f.title} className="bg-white rounded-xl p-6 border border-slate-100 shadow-card hover:shadow-card-hover transition-shadow">
                <div className="w-10 h-10 bg-slate-50 rounded-lg flex items-center justify-center mb-4">{f.icon}</div>
                <h3 className="font-semibold text-slate-900 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMPARISON */}
      <section className="py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-slate-900 mb-3">StableBridge vs Traditional SWIFT</h2>
            <p className="text-slate-600">See why 500+ businesses choose crypto rails over correspondent banking.</p>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 shadow-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-6 py-4 text-left font-semibold text-slate-700">Feature</th>
                  <th className="px-6 py-4 text-center font-semibold text-brand-900">StableBridge</th>
                  <th className="px-6 py-4 text-center font-semibold text-slate-500">Traditional SWIFT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ['Settlement Time', '< 30 seconds', '2–5 business days'],
                  ['Fee per Transaction', '0.5% platform fee', '3–6% total cost'],
                  ['Availability', '24/7/365', 'Banking hours only'],
                  ['FIRC Documentation', '✓ Auto-generated', '✓ via AD bank (slow)'],
                  ['Minimum Amount', '$10 USDT', '$500+ practical minimum'],
                  ['KYC Compliance', '✓ Full AML/KYC stack', '✓ via correspondent bank'],
                  ['API Integration', '✓ REST API + SDK', '✗ Manual/SWIFT MT messages'],
                  ['Transparency', '✓ Real-time tracking', '✗ Opaque, batch reporting'],
                ].map(([feature, ours, theirs]) => (
                  <tr key={feature} className="hover:bg-slate-50/50">
                    <td className="px-6 py-3.5 font-medium text-slate-700">{feature}</td>
                    <td className="px-6 py-3.5 text-center text-emerald-700 font-medium">{ours}</td>
                    <td className="px-6 py-3.5 text-center text-slate-500">{theirs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="py-24 bg-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-4xl font-bold text-slate-900 mb-4">Simple, volume-based pricing</h2>
            <p className="text-slate-600 text-lg">Start for free. Scale as you grow. No setup fees for the first 3 months.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                tier: 'Starter',
                price: '0.8%',
                volume: 'Up to $100K/month',
                rateLimit: '100 req/min',
                support: 'Email (48hr SLA)',
                features: ['USDT & USDC off-ramp', 'INR via IMPS/UPI', 'Pool wallet', 'Basic dashboard', 'REST API + Postman', 'Sandbox environment'],
                highlight: false,
                cta: 'Start for Free',
              },
              {
                tier: 'Growth',
                price: '0.5%',
                volume: '$100K – $1M/month',
                rateLimit: '1,000 req/min',
                support: 'Email + Slack (24hr SLA)',
                features: ['Everything in Starter', 'Multi-currency (EUR, GBP)', 'Webhook retry + DLQ', 'Advanced analytics', 'Node.js SDK', 'Role-based team access'],
                highlight: true,
                cta: 'Get Started',
              },
              {
                tier: 'Enterprise',
                price: '0.3%',
                volume: '>$1M/month',
                rateLimit: 'Custom',
                support: 'Dedicated team (4hr SLA)',
                features: ['Everything in Growth', 'Custom SLA', 'White-label dashboard', 'Batch payout API', 'Auto-reconciliation', 'Dedicated compliance support'],
                highlight: false,
                cta: 'Contact Sales',
              },
            ].map(plan => (
              <div key={plan.tier} className={`rounded-xl p-8 border ${plan.highlight ? 'bg-brand-900 border-brand-700 text-white shadow-xl scale-105' : 'bg-white border-slate-200 shadow-card'}`}>
                <div className="mb-6">
                  {plan.highlight && <div className="text-xs font-bold text-teal-400 uppercase tracking-wider mb-2">Most Popular</div>}
                  <h3 className={`text-xl font-bold mb-1 ${plan.highlight ? 'text-white' : 'text-slate-900'}`}>{plan.tier}</h3>
                  <div className={`text-4xl font-bold mb-1 ${plan.highlight ? 'text-teal-400' : 'text-brand-900'}`}>{plan.price}</div>
                  <div className={`text-sm ${plan.highlight ? 'text-white/60' : 'text-slate-500'}`}>{plan.volume}</div>
                </div>
                <ul className="space-y-2.5 mb-8">
                  {plan.features.map(f => (
                    <li key={f} className={`flex items-center gap-2 text-sm ${plan.highlight ? 'text-white/80' : 'text-slate-600'}`}>
                      <CheckCircle2 size={15} className={plan.highlight ? 'text-teal-400' : 'text-emerald-500'} />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/onboarding"
                  className={`w-full flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg font-semibold text-sm transition-colors ${plan.highlight ? 'bg-teal-500 hover:bg-teal-400 text-white' : 'bg-brand-900 hover:bg-brand-800 text-white'}`}
                >
                  {plan.cta} <ArrowRight size={14} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* USE CASES */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-slate-900 mb-3">Built for every B2B use case</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { title: 'Crypto Exchanges', desc: 'Enable INR withdrawals for your Indian users with instant IMPS settlement and full KYC compliance.', icon: '🏦' },
              { title: 'Remittance Platforms', desc: 'Replace expensive SWIFT rails with stablecoin infrastructure. Offer your users zero-fee transfers.', icon: '💸' },
              { title: 'Web3 Wallets', desc: 'Add a "Cash Out to Bank" button. Users get INR without ever managing crypto wallets.', icon: '👛' },
              { title: 'B2B Trade Payments', desc: 'Indian exporters receive FIRC-documented foreign payments — usable for GST credits and export incentives.', icon: '🏭' },
              { title: 'Payroll Platforms', desc: 'Pay remote Indian contractors instantly in INR. No intermediary banks, no delay.', icon: '👥' },
              { title: 'Gaming & NFTs', desc: 'Convert in-game earnings and NFT proceeds to INR directly to players\' bank accounts.', icon: '🎮' },
            ].map(uc => (
              <div key={uc.title} className="bg-slate-50 rounded-xl p-6 border border-slate-100 hover:border-brand-200 transition-colors">
                <div className="text-3xl mb-3">{uc.icon}</div>
                <h3 className="font-semibold text-slate-900 mb-2">{uc.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{uc.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-r from-brand-900 to-brand-700 py-20">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-4xl font-bold text-white mb-4">Ready to bridge the gap?</h2>
          <p className="text-white/70 text-lg mb-10 max-w-xl mx-auto">
            Join businesses already using StableBridge to move money faster, cheaper, and fully compliant. Go live in 21 days.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/onboarding" className="inline-flex items-center justify-center gap-2 bg-teal-500 hover:bg-teal-400 text-white font-semibold px-8 py-3.5 rounded-lg transition-colors text-base">
              Start Merchant Onboarding <ArrowRight size={18} />
            </Link>
            <a href="#" className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 border border-white/30 text-white font-semibold px-8 py-3.5 rounded-lg transition-colors text-base">
              View API Documentation
            </a>
          </div>
          <p className="text-white/40 text-sm mt-6">No credit card required · Sandbox available immediately · FIRC-compliant from day 1</p>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-slate-900 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-10 mb-12">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-sm">SB</span>
                </div>
                <span className="font-bold text-lg">StableBridge</span>
              </div>
              <p className="text-slate-400 text-sm leading-relaxed">B2B2C crypto off-ramp infrastructure. Powering the next generation of cross-border payments into India and beyond.</p>
            </div>
            {[
              { title: 'Product', links: ['How It Works', 'Features', 'Pricing', 'API Docs', 'SDKs', 'Sandbox'] },
              { title: 'Company', links: ['About', 'Blog', 'Compliance', 'Security', 'Careers'] },
              { title: 'Legal', links: ['Privacy Policy', 'Terms of Service', 'AML Policy', 'Cookie Policy'] },
            ].map(col => (
              <div key={col.title}>
                <h4 className="font-semibold mb-4 text-white">{col.title}</h4>
                <ul className="space-y-2">
                  {col.links.map(link => (
                    <li key={link}><a href="#" className="text-slate-400 hover:text-white text-sm transition-colors">{link}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-slate-500 text-sm">© 2026 StableBridge (Pi42 Initiative). All rights reserved. FIU-IND Registered.</p>
            <div className="flex gap-6">
              <span className="text-slate-500 text-xs bg-slate-800 px-3 py-1 rounded-full">FIU-IND ✓</span>
              <span className="text-slate-500 text-xs bg-slate-800 px-3 py-1 rounded-full">PMLA Compliant</span>
              <span className="text-slate-500 text-xs bg-slate-800 px-3 py-1 rounded-full">AD Bank Partner</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
