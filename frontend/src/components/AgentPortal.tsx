import React, { useState } from 'react';
import { Quote, Product, Policy } from '../lib/types';
import { StatusBadge } from './StatusBadge';
import { api } from '../lib/api';
import { Calculator, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';

interface AgentPortalProps {
  quotes: Quote[];
  products: Product[];
  onReload: () => void;
}

export const AgentPortal: React.FC<AgentPortalProps> = ({ quotes, products, onReload }) => {
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || 'prd_auto_comp');
  const [sumInsured, setSumInsured] = useState('50000');
  const [deductible, setDeductible] = useState('500');
  const [riskTier, setRiskTier] = useState('standard');
  const [createdQuote, setCreatedQuote] = useState<Quote | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const activeProduct = products.find((p) => p.id === selectedProductId);

  const handleGenerateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const q = await api.createQuote({
        productId: selectedProductId,
        totalSumInsured: Number(sumInsured),
        deductible: Number(deductible),
        riskTier,
      });
      setCreatedQuote(q);
      onReload();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleConvertPolicy = async (quoteId: string) => {
    setConvertingId(quoteId);
    try {
      await api.convertQuoteToPolicy(quoteId);
      onReload();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setConvertingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Agent Workflow Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-1 flex items-center space-x-2">
          <Calculator className="w-5 h-5 text-indigo-600" />
          <span>Agent Quote Generation & Rating Engine Workflow</span>
        </h3>
        <p className="text-xs text-slate-500 mb-6">
          Price insurance packages using verified risk tiers and actuarial rule parameters.
        </p>

        <form onSubmit={handleGenerateQuote} className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Insurance Product</label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Sum Insured Limit ($)</label>
            <input
              type="number"
              value={sumInsured}
              onChange={(e) => setSumInsured(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5"
              required
            />
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Deductible ($)</label>
            <select
              value={deductible}
              onChange={(e) => setDeductible(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5"
            >
              <option value="250">$250 (0% discount)</option>
              <option value="500">$500 (8% discount)</option>
              <option value="1000">$1,000 (15% discount)</option>
              <option value="2500">$2,500 (22% discount)</option>
            </select>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Applicant Risk Tier</label>
            <select
              value={riskTier}
              onChange={(e) => setRiskTier(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5"
            >
              <option value="preferred">Preferred (0.85x Multiplier)</option>
              <option value="standard">Standard (1.00x Multiplier)</option>
              <option value="substandard">Substandard (1.35x Multiplier)</option>
              <option value="high_risk">High Risk (1.80x Multiplier)</option>
            </select>
          </div>

          <div className="md:col-span-4 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow transition flex items-center space-x-2"
            >
              <span>Calculate & Issue Quote</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>

        {createdQuote && (
          <div className="mt-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-emerald-800">Quote Successfully Generated:</span>
              <div className="font-mono text-sm font-bold text-emerald-900">{createdQuote.quote_number}</div>
              <div className="text-xs text-emerald-700">Calculated Annual Premium: ${createdQuote.calculated_premium.toLocaleString()}</div>
            </div>
            <button
              onClick={() => handleConvertPolicy(createdQuote.id)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow"
            >
              Convert to Policy
            </button>
          </div>
        )}
      </div>

      {/* Quotes Pipeline Table */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-4">Recent Agent Quotes Pipeline</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Quote Number</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Coverage Limit</th>
                <th className="py-3 px-4">Calculated Premium</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {quotes.map((q) => (
                <tr key={q.id} className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-mono font-bold text-slate-800">{q.quote_number}</td>
                  <td className="py-3 px-4 text-slate-600">{q.product_id}</td>
                  <td className="py-3 px-4 font-semibold text-slate-900">${q.total_sum_insured.toLocaleString()}</td>
                  <td className="py-3 px-4 font-bold text-indigo-700">${q.calculated_premium.toLocaleString()}/yr</td>
                  <td className="py-3 px-4"><StatusBadge status={q.status} /></td>
                  <td className="py-3 px-4 text-right">
                    {q.status !== 'converted' ? (
                      <button
                        onClick={() => handleConvertPolicy(q.id)}
                        disabled={convertingId === q.id}
                        className="px-3 py-1.5 bg-slate-900 text-white hover:bg-slate-800 rounded-lg font-medium transition"
                      >
                        {convertingId === q.id ? 'Converting...' : 'Issue Policy'}
                      </button>
                    ) : (
                      <span className="text-emerald-600 font-semibold flex items-center justify-end space-x-1">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Policy Active</span>
                      </span>
                    )}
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
