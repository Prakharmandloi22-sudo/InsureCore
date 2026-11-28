import React, { useState } from 'react';
import { AuditLog } from '../lib/types';
import { StatusBadge } from './StatusBadge';
import { BarChart3, AlertOctagon, History, RotateCcw } from 'lucide-react';

interface AdminPortalProps {
  auditLogs: AuditLog[];
  analyticsSummary: any;
  onReload: () => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({ auditLogs, analyticsSummary, onReload }) => {
  const [filterQuery, setFilterQuery] = useState('');

  const filteredLogs = auditLogs.filter(
    (l) =>
      l.action.toLowerCase().includes(filterQuery.toLowerCase()) ||
      l.entity_type.toLowerCase().includes(filterQuery.toLowerCase()) ||
      l.entity_id.toLowerCase().includes(filterQuery.toLowerCase())
  );

  return (
    <div className="space-y-8">
      {/* Analytics KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Claims Volume</div>
          <div className="text-3xl font-extrabold text-slate-900 mt-1">
            {analyticsSummary?.total_claims_count ?? 3} Claims
          </div>
          <div className="text-xs text-slate-400 mt-2">Across all personal & commercial lines</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Total Paid Volume</div>
          <div className="text-3xl font-extrabold text-emerald-600 mt-1">
            ${(analyticsSummary?.total_paid_volume ?? 8150).toLocaleString()}
          </div>
          <div className="text-xs text-emerald-700 mt-2 font-medium">Fully disbursed settlements</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Average Processing Cycle</div>
          <div className="text-3xl font-extrabold text-indigo-600 mt-1">
            {analyticsSummary?.average_processing_time_days ?? 4.2} Days
          </div>
          <div className="text-xs text-indigo-700 mt-2 font-medium">Submission to payout</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Calculated Loss Ratio</div>
          <div className="text-3xl font-extrabold text-amber-600 mt-1">
            {analyticsSummary?.loss_ratio_percentage ?? 48.5}%
          </div>
          <div className="text-xs text-amber-700 mt-2 font-medium">Optimal actuarial band (40-60%)</div>
        </div>
      </div>

      {/* Anomaly Indicator Radar */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-2 flex items-center space-x-2">
          <AlertOctagon className="w-5 h-5 text-rose-600" />
          <span>Claims Anomaly Detection & Anti-Fraud Indicators</span>
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Heuristic risk evaluation detecting rapid post-inception claims, limit threshold proximity, and repeat claimant activity.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 bg-amber-50/50 border border-amber-200 rounded-xl">
            <span className="font-bold text-amber-900 block mb-1">Inception Proximity Radar</span>
            <p className="text-amber-800">
              Flags any loss occurring within 7 days of policy effective date to detect pre-existing loss concealment.
            </p>
          </div>
          <div className="p-4 bg-sky-50/50 border border-sky-200 rounded-xl">
            <span className="font-bold text-sky-900 block mb-1">Limit Ratio Scrutiny</span>
            <p className="text-sky-800">
              Flags claims whose claimed amount is &ge;90% of policy limit to trigger mandatory field assessment.
            </p>
          </div>
          <div className="p-4 bg-purple-50/50 border border-purple-200 rounded-xl">
            <span className="font-bold text-purple-900 block mb-1">Repeat Claimant Tally</span>
            <p className="text-purple-800">
              Monitors policyholder frequency to flag &ge;2 losses filed within any rolling 90-day window.
            </p>
          </div>
        </div>
      </div>

      {/* Immutable Audit Trail */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
              <History className="w-5 h-5 text-indigo-600" />
              <span>Immutable Audit Trail & Regulatory Event Stream</span>
            </h3>
            <p className="text-xs text-slate-500">Every state mutation, approval, endorsement, and settlement is cryptographically logged.</p>
          </div>
          <input
            type="text"
            placeholder="Search action or entity..."
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-64"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Entity Type</th>
                <th className="py-3 px-4">Entity ID</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Actor ID</th>
                <th className="py-3 px-4">Actor Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/50">
                  <td className="py-2.5 px-4 text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                  <td className="py-2.5 px-4 font-bold text-slate-800 uppercase">{log.entity_type}</td>
                  <td className="py-2.5 px-4 text-slate-600">{log.entity_id}</td>
                  <td className="py-2.5 px-4 font-semibold text-indigo-700">{log.action}</td>
                  <td className="py-2.5 px-4 text-slate-500">{log.actor_id || 'system'}</td>
                  <td className="py-2.5 px-4 font-semibold text-slate-700 capitalize">{log.actor_role || 'system'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
