import React, { useState } from 'react';
import { Claim, Settlement } from '../lib/types';
import { StatusBadge } from './StatusBadge';
import { api } from '../lib/api';
import { Landmark, ArrowRight, AlertTriangle, ShieldCheck, CheckCircle2 } from 'lucide-react';

interface FinancePortalProps {
  claims: Claim[];
  settlements: Settlement[];
  onReload: () => void;
}

export const FinancePortal: React.FC<FinancePortalProps> = ({ claims, settlements, onReload }) => {
  const [selectedClaimId, setSelectedClaimId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('direct_deposit');
  const [customKey, setCustomKey] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [duplicateAlert, setDuplicateAlert] = useState<string | null>(null);

  const approvedClaims = claims.filter((c) => c.status === 'approved');

  const handleExecutePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClaimId) return;
    setIsProcessing(true);
    setDuplicateAlert(null);
    try {
      await api.executeSettlement(selectedClaimId, paymentMethod, customKey || undefined);
      alert('Payout successfully dispatched to policyholder!');
      onReload();
    } catch (err: any) {
      if (err.message.includes('Double settlement') || err.message.includes('CLAIM_ALREADY_SETTLED')) {
        setDuplicateAlert(err.message);
      } else {
        alert(err.message);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const testDuplicatePayout = async (claimId: string) => {
    setDuplicateAlert(null);
    try {
      await api.executeSettlement(claimId, 'instant_payout', `duplicate_probe_${Date.now()}`);
      alert('Unexpected: duplicate succeeded?');
    } catch (err: any) {
      setDuplicateAlert(`CAPSTONE RULE ENFORCED: ${err.message}`);
    }
  };

  return (
    <div className="space-y-8">
      {/* Capstone Domain Rule Alert Banner */}
      {duplicateAlert && (
        <div className="p-4 bg-rose-50 border-2 border-rose-400 rounded-2xl flex items-start space-x-3 text-rose-800 shadow-sm animate-pulse">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600 mt-0.5" />
          <div>
            <div className="font-bold text-sm">Strict Constraint Violation Prevented</div>
            <div className="text-xs mt-0.5">{duplicateAlert}</div>
          </div>
        </div>
      )}

      {/* Settlement Dispatch Console */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-1 flex items-center space-x-2">
          <Landmark className="w-5 h-5 text-emerald-600" />
          <span>Claims Settlement & Treasury Payout Terminal</span>
        </h3>
        <p className="text-xs text-slate-500 mb-6">
          Execute idempotent financial payouts with ACID transactional locking to guarantee no claim is ever paid twice.
        </p>

        <form onSubmit={handleExecutePayout} className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Approved Claim to Settle</label>
            <select
              value={selectedClaimId}
              onChange={(e) => setSelectedClaimId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5 font-mono"
              required
            >
              <option value="">-- Select Approved Claim --</option>
              {approvedClaims.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.claim_number} - Payable: ${c.payable_amount.toLocaleString()} ({c.claim_type})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Payout Rail / Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5"
            >
              <option value="direct_deposit">ACH Direct Deposit (Standard)</option>
              <option value="instant_payout">Instant Card Payout (Visa Direct / Mastercard Send)</option>
              <option value="bank_transfer">Wire / Real-Time Rails</option>
              <option value="cheque">Physical Treasury Cheque</option>
            </select>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Custom Idempotency Key (Optional)</label>
            <input
              type="text"
              placeholder="Auto-generated if empty"
              value={customKey}
              onChange={(e) => setCustomKey(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5 font-mono text-[11px]"
            />
          </div>

          <div className="sm:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={isProcessing || !selectedClaimId}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow text-xs flex items-center space-x-2 disabled:opacity-50"
            >
              <span>{isProcessing ? 'Dispatching...' : 'Execute Idempotent Payout'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      {/* Completed Settlements Ledger */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-4">Settlement Ledger & Proof of Payout</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Settlement #</th>
                <th className="py-3 px-4">Claim ID</th>
                <th className="py-3 px-4">Dispatched Payout</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Gateway Reference</th>
                <th className="py-3 px-4">Idempotency Key</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Duplicate Guard Drill</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {settlements.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-mono font-bold text-slate-900">{s.settlement_number}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{s.claim_id}</td>
                  <td className="py-3 px-4 font-bold text-emerald-700">${s.payout_amount.toLocaleString()}</td>
                  <td className="py-3 px-4 capitalize text-slate-600">{s.payment_method.replace(/_/g, ' ')}</td>
                  <td className="py-3 px-4 font-mono text-slate-500">{s.transaction_reference}</td>
                  <td className="py-3 px-4 font-mono text-[10px] text-slate-400 max-w-[120px] truncate">{s.idempotency_key}</td>
                  <td className="py-3 px-4"><StatusBadge status={s.status} /></td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => testDuplicatePayout(s.claim_id)}
                      className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-semibold transition"
                      title="Test duplicate payout prevention constraint"
                    >
                      Attempt Double Pay
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
