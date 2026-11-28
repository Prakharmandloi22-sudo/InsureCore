import React, { useState } from 'react';
import { Claim } from '../lib/types';
import { StatusBadge } from './StatusBadge';
import { api } from '../lib/api';
import { CheckCircle2, XCircle, UserCheck, FileSearch, ShieldCheck } from 'lucide-react';

interface ClaimsOfficerPortalProps {
  claims: Claim[];
  onReload: () => void;
}

export const ClaimsOfficerPortal: React.FC<ClaimsOfficerPortalProps> = ({ claims, onReload }) => {
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [adjudicateDeductible, setAdjudicateDeductible] = useState('500');
  const [approvedAmount, setApprovedAmount] = useState('3000');
  const [notes, setNotes] = useState('Damage verified against estimate and incident report.');
  const [rejectionReason, setRejectionReason] = useState('Peril not covered under policy schedule.');

  const selectedClaim = claims.find((c) => c.id === selectedClaimId);

  const handleAssign = async (claimId: string) => {
    try {
      await api.assignClaim(claimId);
      onReload();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleAssess = async () => {
    if (!selectedClaimId) return;
    try {
      await api.assessClaim(selectedClaimId, {
        notes,
        deductibleApplied: Number(adjudicateDeductible),
        approvedAmount: Number(approvedAmount),
      });
      alert('Claim assessed successfully.');
      onReload();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleApprove = async (claimId: string) => {
    try {
      await api.approveClaim(claimId);
      alert('Claim approved and queued for finance settlement.');
      onReload();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleReject = async (claimId: string) => {
    try {
      await api.rejectClaim(claimId, rejectionReason);
      alert('Claim marked rejected.');
      onReload();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Overview */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Claims Adjudication & Investigation Queue</h3>
          <p className="text-xs text-slate-500">Adjudicate submitted claims, verify evidence hashes, and approve settlements.</p>
        </div>
        <div className="flex space-x-2">
          <span className="text-xs bg-sky-50 text-sky-700 px-3 py-1.5 rounded-xl font-bold border border-sky-200">
            {claims.filter((c) => c.status === 'submitted' || c.status === 'under_review').length} Pending Adjudication
          </span>
        </div>
      </div>

      {/* Main Review Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Claims List */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <h4 className="text-sm font-bold text-slate-900 mb-4">Adjudication Queue</h4>
          <div className="space-y-3">
            {claims.map((c) => (
              <div
                key={c.id}
                onClick={() => {
                  setSelectedClaimId(c.id);
                  setApprovedAmount(String(c.claimed_amount));
                }}
                className={`border rounded-xl p-4 cursor-pointer transition ${
                  selectedClaimId === c.id ? 'border-sky-500 bg-sky-50/30' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono font-bold text-xs text-slate-900">{c.claim_number}</span>
                    <span className="ml-2 text-xs text-slate-500">Policy: {c.policy_id}</span>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
                <div className="mt-3 flex justify-between items-center text-xs">
                  <div>
                    <span className="text-slate-400">Claimed: </span>
                    <span className="font-bold text-slate-800">${c.claimed_amount.toLocaleString()}</span>
                  </div>
                  {c.assigned_officer_id ? (
                    <span className="text-slate-500 font-medium">Assigned: {c.assigned_officer_id}</span>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAssign(c.id);
                      }}
                      className="px-2.5 py-1 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-lg text-xs font-semibold"
                    >
                      Self-Assign
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Adjudication Detail Panel */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <h4 className="text-sm font-bold text-slate-900 mb-4 flex items-center space-x-2">
            <FileSearch className="w-4 h-4 text-sky-600" />
            <span>Adjudication Inspector</span>
          </h4>

          {selectedClaim ? (
            <div className="space-y-4 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="font-mono font-bold text-slate-900">{selectedClaim.claim_number}</div>
                <div className="text-slate-500 mt-1">Incident: {selectedClaim.incident_date} ({selectedClaim.claim_type})</div>
                <p className="mt-2 text-slate-700 italic">"{selectedClaim.description}"</p>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Approved Loss Amount ($)</label>
                <input
                  type="number"
                  value={approvedAmount}
                  onChange={(e) => setApprovedAmount(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Deductible Applied ($)</label>
                <input
                  type="number"
                  value={adjudicateDeductible}
                  onChange={(e) => setAdjudicateDeductible(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Assessment Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2"
                />
              </div>

              <button
                type="button"
                onClick={handleAssess}
                className="w-full py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-lg shadow"
              >
                Record Assessment
              </button>

              <div className="pt-3 border-t border-slate-200 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleApprove(selectedClaim.id)}
                  disabled={selectedClaim.status === 'approved' || selectedClaim.status === 'settled'}
                  className="py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shadow disabled:opacity-50 flex items-center justify-center space-x-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleReject(selectedClaim.id)}
                  disabled={selectedClaim.status === 'approved' || selectedClaim.status === 'settled'}
                  className="py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg shadow disabled:opacity-50 flex items-center justify-center space-x-1"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-400 text-xs">
              Select a claim from the queue to adjudicate and review.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
