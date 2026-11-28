import React, { useState } from 'react';
import { Policy, Product } from '../lib/types';
import { StatusBadge } from './StatusBadge';
import { api } from '../lib/api';
import { FileCheck, ShieldAlert, Check, X } from 'lucide-react';

interface UnderwriterPortalProps {
  policies: Policy[];
  products: Product[];
  onReload: () => void;
}

export const UnderwriterPortal: React.FC<UnderwriterPortalProps> = ({ policies, products, onReload }) => {
  const [endorsementPolicyId, setEndorsementPolicyId] = useState(policies[0]?.id || '');
  const [endorsementType, setEndorsementType] = useState('coverage_increase');
  const [coverageDelta, setCoverageDelta] = useState('25000');
  const [premiumDelta, setPremiumDelta] = useState('150');

  const handleApplyEndorsement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.requestEndorsement(endorsementPolicyId, {
        endorsementType,
        changes: { total_sum_insured_delta: Number(coverageDelta) },
        effectiveDate: new Date().toISOString().split('T')[0],
        premiumDelta: Number(premiumDelta),
      });
      alert('Policy Endorsement requested and applied.');
      onReload();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-8">
      {/* Portfolio Underwriting Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Total Book of Business</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{policies.length} Policies</div>
          <div className="text-xs text-emerald-600 mt-2 font-medium">100% solvency compliance</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Aggregate In-Force Exposure</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            ${policies.reduce((acc, p) => acc + p.total_sum_insured, 0).toLocaleString()}
          </div>
          <div className="text-xs text-sky-600 mt-2 font-medium">Total Sum Insured</div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Gross Written Premium Run-Rate</div>
          <div className="text-2xl font-bold text-indigo-700 mt-1">
            ${policies.reduce((acc, p) => acc + p.annual_premium, 0).toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-2 font-medium">Annualized collected</div>
        </div>
      </div>

      {/* Endorsement Console */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-2 flex items-center space-x-2">
          <FileCheck className="w-5 h-5 text-sky-600" />
          <span>Policy Modification & Endorsements Console</span>
        </h3>
        <p className="text-xs text-slate-500 mb-4">Apply mid-term coverage adjustments and rate revisions to in-force policies.</p>
        <form onSubmit={handleApplyEndorsement} className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Target Policy</label>
            <select
              value={endorsementPolicyId}
              onChange={(e) => setEndorsementPolicyId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2"
            >
              {policies.map((p) => (
                <option key={p.id} value={p.id}>{p.policy_number} (${p.total_sum_insured.toLocaleString()})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Endorsement Type</label>
            <select
              value={endorsementType}
              onChange={(e) => setEndorsementType(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2"
            >
              <option value="coverage_increase">Coverage Limit Increase</option>
              <option value="coverage_decrease">Coverage Limit Decrease</option>
              <option value="deductible_change">Deductible Adjustment</option>
              <option value="address_change">Insured Asset Address Update</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Coverage Delta ($)</label>
            <input
              type="number"
              value={coverageDelta}
              onChange={(e) => setCoverageDelta(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Annual Premium Delta ($)</label>
            <input
              type="number"
              value={premiumDelta}
              onChange={(e) => setPremiumDelta(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2"
            />
          </div>
          <div className="sm:col-span-4 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-semibold shadow"
            >
              Apply Endorsement
            </button>
          </div>
        </form>
      </div>

      {/* Policies Underwriting Table */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-4">In-Force Policy Portfolio</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Policy #</th>
                <th className="py-3 px-4">Policyholder ID</th>
                <th className="py-3 px-4">Product Code</th>
                <th className="py-3 px-4">Coverage Limit</th>
                <th className="py-3 px-4">Annual Premium</th>
                <th className="py-3 px-4">Effective Window</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {policies.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-mono font-bold text-slate-900">{p.policy_number}</td>
                  <td className="py-3 px-4 text-slate-600 font-mono">{p.policyholder_id}</td>
                  <td className="py-3 px-4 text-slate-600">{p.product_id}</td>
                  <td className="py-3 px-4 font-bold text-slate-900">${p.total_sum_insured.toLocaleString()}</td>
                  <td className="py-3 px-4 font-semibold text-indigo-700">${p.annual_premium.toLocaleString()}</td>
                  <td className="py-3 px-4 text-slate-500">{p.start_date} to {p.end_date}</td>
                  <td className="py-3 px-4"><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
