import React, { useState } from 'react';
import { Wallet, Copy, Plus, RefreshCw, Shield, CheckCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { createTopupSimulator } from '../../context/AppContext';
import { formatCrypto, formatDate, generateWalletAddress, generateLiminalWalletId, generateId } from '../../utils/helpers';
import { LiminalWallet, CryptoNetwork, CryptoToken, PoolTopup } from '../../types';
import clsx from 'clsx';

function WalletCard({ wallet }: { wallet: LiminalWallet }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard.writeText(wallet.address); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const typeColors: Record<LiminalWallet['type'], string> = {
    merchant_pool: 'bg-brand-50 border-brand-200 text-brand-700',
    merchant_hot: 'bg-teal-50 border-teal-200 text-teal-700',
    customer: 'bg-slate-50 border-slate-200 text-slate-600',
  };
  const typeLabel: Record<LiminalWallet['type'], string> = { merchant_pool: 'Pool Wallet', merchant_hot: 'Hot Wallet', customer: 'Customer' };
  return (
    <div className="card p-5 hover:shadow-card-hover transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={clsx('w-10 h-10 rounded-xl flex items-center justify-center', wallet.type === 'merchant_pool' ? 'bg-brand-100' : wallet.type === 'merchant_hot' ? 'bg-teal-100' : 'bg-slate-100')}>
            <Wallet size={18} className={wallet.type === 'merchant_pool' ? 'text-brand-600' : wallet.type === 'merchant_hot' ? 'text-teal-600' : 'text-slate-500'} />
          </div>
          <div>
            <p className="font-semibold text-brand-900 text-sm">{wallet.label}</p>
            <span className={clsx('text-xs font-medium px-2 py-0.5 rounded-full border', typeColors[wallet.type])}>{typeLabel[wallet.type]}</span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-brand-900">{formatCrypto(wallet.balance, wallet.token)}</p>
          <p className="text-xs text-slate-400">{wallet.network} · {wallet.token}</p>
        </div>
      </div>
      <div className="bg-slate-50 rounded-lg px-3 py-2 flex items-center gap-2">
        <p className="text-xs font-mono text-slate-600 flex-1 truncate">{wallet.address}</p>
        <button onClick={copy} className="text-slate-400 hover:text-teal-600 transition-colors flex-shrink-0">
          {copied ? <CheckCircle size={14} className="text-emerald-500" /> : <Copy size={14} />}
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
        <span>ID: <span className="font-mono">{wallet.walletId.substring(0, 16)}...</span></span>
        <span>Created {formatDate(wallet.createdAt).split(',')[0]}</span>
      </div>
    </div>
  );
}

export default function Wallets() {
  const { state, dispatch } = useApp();
  const [showTopup, setShowTopup] = useState(false);
  const [topupToken, setTopupToken] = useState<CryptoToken>('USDT');
  const [topupNetwork, setTopupNetwork] = useState<CryptoNetwork>('TRX');
  const [topupAmount, setTopupAmount] = useState('');
  const [depositAddress] = useState(() => generateWalletAddress('TRX'));
  const [copied, setCopied] = useState(false);
  const [generatingWallet, setGeneratingWallet] = useState(false);

  const wallets = state.wallets || [];
  const merchantWallets = wallets.filter(w => w.type !== 'customer');
  const customerWallets = wallets.filter(w => w.type === 'customer');
  const totalCustody = wallets.reduce((s, w) => s + w.balance, 0);

  const activeTopup = (state.poolTopups || []).find(t => ['awaiting_deposit', 'detected', 'confirming'].includes(t.status));

  const copyAddress = () => { navigator.clipboard.writeText(depositAddress); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  const handleGenerateWallet = () => {
    setGeneratingWallet(true);
    setTimeout(() => {
      const nw: LiminalWallet = {
        id: generateId('wal'), walletId: generateLiminalWalletId(),
        address: generateWalletAddress(topupNetwork), network: topupNetwork, token: topupToken,
        balance: 0, type: 'merchant_hot', ownerId: state.merchant?.id || '',
        label: `Hot Wallet (${topupNetwork})`, createdAt: new Date().toISOString(),
      };
      dispatch({ type: 'ADD_WALLET', payload: nw });
      dispatch({ type: 'ADD_AUDIT_LOG', payload: { id: generateId('log'), action: 'wallet_generated', actor: state.merchant?.email || 'system', entityType: 'wallet', entityId: nw.id, description: `Liminal MPC wallet generated (${topupNetwork}·${topupToken})`, metadata: { network: topupNetwork, token: topupToken }, ipAddress: '10.0.0.1', timestamp: new Date().toISOString() } });
      setGeneratingWallet(false);
    }, 2500);
  };

  const handleRequestTopup = () => {
    if (!topupAmount) return;
    const topup: PoolTopup = {
      id: generateId('topup'), merchantId: state.merchant?.id || '',
      amount: parseFloat(topupAmount), token: topupToken, network: topupNetwork,
      depositAddress, status: 'awaiting_deposit',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    };
    dispatch({ type: 'ADD_POOL_TOPUP', payload: topup });
    dispatch({ type: 'ADD_AUDIT_LOG', payload: { id: generateId('log'), action: 'pool_topup_requested', actor: state.merchant?.email || 'system', entityType: 'wallet', entityId: topup.id, description: `Pool top-up of ${topupAmount} ${topupToken} requested`, metadata: { amount: parseFloat(topupAmount), token: topupToken }, ipAddress: '103.21.45.67', timestamp: new Date().toISOString() } });
    createTopupSimulator(dispatch, topup, state.merchant?.poolBalance ?? 0);
    setShowTopup(false);
    setTopupAmount('');
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Liminal Wallets</h1>
          <p className="text-slate-500 text-sm mt-1">MPC-secured wallet infrastructure & USDT custody</p>
        </div>
        <div className="flex gap-3">
          <button onClick={() => setShowTopup(true)} className="btn-teal text-sm px-4 py-2"><Plus size={14} className="inline mr-1.5" />Pool Top-up</button>
          <button onClick={handleGenerateWallet} disabled={generatingWallet} className="btn-secondary text-sm px-4 py-2">
            {generatingWallet ? <><RefreshCw size={14} className="inline mr-1.5 animate-spin" />Generating...</> : <><Plus size={14} className="inline mr-1.5" />New Wallet</>}
          </button>
        </div>
      </div>

      {/* Active topup status */}
      {activeTopup && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Pool Top-up In Progress</p>
            <p className="text-xs text-amber-600">Status: {activeTopup.status.replace('_', ' ')} · {formatCrypto(activeTopup.amount, activeTopup.token)} · {activeTopup.confirmations ? `${activeTopup.confirmations}/6 confirmations` : 'Awaiting deposit...'}</p>
          </div>
        </div>
      )}

      <div className="bg-gradient-to-r from-brand-900 to-brand-800 rounded-2xl p-5 text-white flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center">
            <Shield size={24} className="text-teal-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-bold text-lg">Liminal Custody</span>
              <span className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">● Connected</span>
            </div>
            <p className="text-brand-300 text-sm">MPC multi-signature · USDT/USDC custody · Automated signing</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-brand-300 text-xs mb-1">Total Under Custody</p>
          <p className="text-2xl font-bold">{formatCrypto(totalCustody, 'USDT')}</p>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-bold text-brand-900 mb-3">Merchant Wallets</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {merchantWallets.map(w => <WalletCard key={w.id} wallet={w} />)}
        </div>
      </div>

      {customerWallets.length > 0 && (
        <div>
          <h2 className="text-lg font-bold text-brand-900 mb-3">Customer Wallets ({customerWallets.length})</h2>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-100 bg-slate-50">{['Customer', 'Network', 'Token', 'Address', 'Wallet ID', 'Created'].map(h => <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">{h}</th>)}</tr></thead>
              <tbody>
                {customerWallets.map(w => {
                  const customer = state.customers.find(c => c.id === w.ownerId);
                  return (
                    <tr key={w.id} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-brand-900">{customer ? `${customer.firstName} ${customer.lastName}` : w.label}</td>
                      <td className="px-4 py-3 text-slate-600">{w.network}</td>
                      <td className="px-4 py-3 text-slate-600">{w.token}</td>
                      <td className="px-4 py-3 font-mono text-xs text-brand-700 max-w-[200px] truncate">{w.address}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{w.walletId.substring(0, 16)}...</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{formatDate(w.createdAt).split(',')[0]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pool Top-up Modal */}
      {showTopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b">
              <h3 className="font-bold text-brand-900 text-lg">Pool Top-up</h3>
              <button onClick={() => setShowTopup(false)} className="text-slate-400 hover:text-slate-600 text-xl">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-brand-900 mb-1">Token</label>
                  <select value={topupToken} onChange={e => setTopupToken(e.target.value as CryptoToken)} className="input-field">
                    <option value="USDT">USDT</option><option value="USDC">USDC</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-brand-900 mb-1">Network</label>
                  <select value={topupNetwork} onChange={e => setTopupNetwork(e.target.value as CryptoNetwork)} className="input-field">
                    <option value="TRX">TRC20 (TRON)</option><option value="ETH">ERC20 (Ethereum)</option><option value="BSC">BEP20 (BSC)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-brand-900 mb-1">Amount ({topupToken})</label>
                <input value={topupAmount} onChange={e => setTopupAmount(e.target.value)} className="input-field" placeholder="e.g. 5000" type="number" />
              </div>
              <div className="bg-brand-950 rounded-xl p-4">
                <p className="text-brand-300 text-xs font-medium mb-2">Deposit Address ({topupNetwork} · {topupToken})</p>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-teal-400 text-xs flex-1 break-all">{depositAddress}</p>
                  <button onClick={copyAddress} className="flex-shrink-0 text-brand-400 hover:text-teal-400">
                    {copied ? <CheckCircle size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
                ⚠️ Send only <strong>{topupToken}</strong> on <strong>{topupNetwork}</strong> network. Liminal detects deposits automatically.
              </div>
              <p className="text-xs text-slate-400 text-center">Demo: balance will be credited in ~12 seconds after confirming</p>
              <div className="flex gap-3">
                <button onClick={() => setShowTopup(false)} className="flex-1 btn-secondary py-2.5">Cancel</button>
                <button onClick={handleRequestTopup} disabled={!topupAmount} className="flex-1 btn-primary py-2.5 disabled:opacity-50">Confirm Top-up</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
