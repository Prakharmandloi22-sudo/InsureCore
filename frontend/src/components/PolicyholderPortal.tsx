import React, { useState } from 'react';
import { Policy, Claim, Product } from '../lib/types';
import { StatusBadge } from './StatusBadge';
import { api } from '../lib/api';
import { FileText, PlusCircle, AlertCircle, Shield, UploadCloud, ArrowRight } from 'lucide-react';

interface PolicyholderPortalProps {
  policies: Policy[];
  claims: Claim[];
  products: Product[];
  onReload: () => void;
}

export const PolicyholderPortal: React.FC<PolicyholderPortalProps> = ({ policies, claims, products, onReload }) => {
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [showAppealModal, setShowAppealModal] = useState<string | null>(null);
  const [showEvidenceModal, setShowEvidenceModal] = useState<string | null>(null);

  // Claim Form State
  const [selectedPolicyId, setSelectedPolicyId] = useState(policies[0]?.id || '');
  const [incidentDate, setIncidentDate] = useState('2026-05-10');
  const [claimType, setClaimType] = useState('collision');
  const [claimedAmount, setClaimedAmount] = useState('2500');
  const [description, setDescription] = useState('Low speed parking collision causing minor bumper damage.');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Appeal Form State
  const [appealReason, setAppealReason] = useState('');
  const [appealEvidence, setAppealEvidence] = useState('');

  // Evidence Form State
  const [evidenceName, setEvidenceName] = useState('police_incident_report.pdf');
  const [evidenceType, setEvidenceType] = useState('police_report');
  const [evidenceNotes, setEvidenceNotes] = useState('Official precinct accident report.');

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await api.submitClaim({
        policyId: selectedPolicyId,
        incidentDate,
        claimType,
        claimedAmount: Number(claimedAmount),
        description,
      });
      setShowClaimModal(false);
      onReload();
    } catch (err: any) {
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAppealSubmit = async (claimId: string) => {
    try {
      await api.submitAppeal(claimId, appealReason, appealEvidence);
      setShowAppealModal(null);
      setAppealReason('');
      onReload();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleEvidenceUpload = async (claimId: string) => {
    try {
      await api.uploadEvidence(claimId, {
        fileName: evidenceName,
        mimeType: 'application/pdf',
        fileSizeBytes: 350000,
        documentType: evidenceType,
        notes: evidenceNotes,
      });
      setShowEvidenceModal(null);
      onReload();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-sky-600 to-indigo-700 rounded-2xl p-6 text-white shadow-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold">Policyholder Self-Service Hub</h2>
          <p className="text-sky-100 text-sm mt-1">Manage active coverages, submit new claims, and track settlements in real time.</p>
        </div>
        <button
          onClick={() => setShowClaimModal(true)}
          className="flex items-center space-x-2 bg-white text-sky-700 hover:bg-sky-50 px-4 py-2.5 rounded-xl font-semibold text-sm shadow transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>File New Claim</span>
        </button>
      </div>

      {/* My Policies */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center space-x-2">
          <Shield className="w-5 h-5 text-sky-600" />
          <span>My Active & Historical Policies</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {policies.map((p) => (
            <div key={p.id} className="border border-slate-200 rounded-xl p-5 hover:border-sky-300 transition bg-slate-50/50">
              <div className="flex justify-between items-start">
                <span className="text-xs font-mono font-bold text-slate-500">{p.policy_number}</span>
                <StatusBadge status={p.status} />
              </div>
              <div className="mt-4">
                <div className="text-2xl font-bold text-slate-900">${p.total_sum_insured.toLocaleString()}</div>
                <div className="text-xs text-slate-500 font-medium">Sum Insured Limit</div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 block">Annual Premium:</span>
                  <span className="font-semibold text-slate-800">${p.annual_premium.toLocaleString()}/yr</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Deductible:</span>
                  <span className="font-semibold text-slate-800">${p.deductible.toLocaleString()}</span>
                </div>
                <div className="col-span-2 mt-1">
                  <span className="text-slate-400 block">Term Validity:</span>
                  <span className="font-semibold text-slate-700">{p.start_date} to {p.end_date}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* My Claims */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center space-x-2">
          <FileText className="w-5 h-5 text-sky-600" />
          <span>My Claims Activity</span>
        </h3>
        {claims.length === 0 ? (
          <div className="text-center py-8 text-slate-400 text-sm">No claims submitted yet.</div>
        ) : (
          <div className="space-y-4">
            {claims.map((c) => (
              <div key={c.id} className="border border-slate-200 rounded-xl p-5 bg-white hover:shadow-sm transition">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-3">
                    <span className="font-mono font-bold text-sm text-slate-900">{c.claim_number}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <span className="text-xs text-slate-400">Incident: {c.incident_date}</span>
                </div>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block">Claimed Amount</span>
                    <span className="text-sm font-bold text-slate-900">${c.claimed_amount.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Approved Amount</span>
                    <span className="text-sm font-bold text-emerald-600">${c.approved_amount.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Payable Settlement</span>
                    <span className="text-sm font-bold text-indigo-600">${c.payable_amount.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setShowEvidenceModal(c.id)}
                      className="text-xs px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition"
                    >
                      + Evidence
                    </button>
                    {c.status === 'rejected' && (
                      <button
                        onClick={() => setShowAppealModal(c.id)}
                        className="text-xs px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg font-medium transition"
                      >
                        File Appeal
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">{c.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Submit Claim Modal */}
      {showClaimModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Submit New Insurance Claim</h3>
            <p className="text-xs text-slate-500 mb-4">Ensure the incident date falls within your active policy period.</p>
            {errorMessage && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
            <form onSubmit={handleClaimSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Target Policy</label>
                <select
                  value={selectedPolicyId}
                  onChange={(e) => setSelectedPolicyId(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5"
                  required
                >
                  {policies.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.policy_number} (${p.total_sum_insured.toLocaleString()} TSI) - {p.status}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Incident Date</label>
                  <input
                    type="date"
                    value={incidentDate}
                    onChange={(e) => setIncidentDate(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-2"
                    required
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Claim Type</label>
                  <select
                    value={claimType}
                    onChange={(e) => setClaimType(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-2"
                  >
                    <option value="collision">Collision Damage</option>
                    <option value="theft">Theft / Vandalism</option>
                    <option value="water_damage">Water / Pipe Rupture</option>
                    <option value="glass_damage">Glass Chip / Crack</option>
                    <option value="fire">Fire & Atmospheric</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Claimed Amount ($)</label>
                <input
                  type="number"
                  value={claimedAmount}
                  onChange={(e) => setClaimedAmount(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5"
                  required
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Incident Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5"
                  required
                />
              </div>
              <div className="flex justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowClaimModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-sky-600 text-white rounded-lg hover:bg-sky-700 font-semibold shadow"
                >
                  {isSubmitting ? 'Verifying...' : 'Submit Claim'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Evidence Upload Modal */}
      {showEvidenceModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 text-xs">
            <h3 className="text-base font-bold text-slate-900 mb-2">Upload Supporting Evidence</h3>
            <div className="space-y-3 mt-4">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Document File Name</label>
                <input
                  type="text"
                  value={evidenceName}
                  onChange={(e) => setEvidenceName(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Document Type</label>
                <select
                  value={evidenceType}
                  onChange={(e) => setEvidenceType(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2"
                >
                  <option value="police_report">Police Precinct Report</option>
                  <option value="photo">Damage Scene Photo</option>
                  <option value="repair_estimate">Licensed Mechanic Estimate</option>
                  <option value="receipt">Medical / Out-of-pocket Receipt</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Document Notes</label>
                <textarea
                  rows={2}
                  value={evidenceNotes}
                  onChange={(e) => setEvidenceNotes(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2"
                />
              </div>
              <div className="flex justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowEvidenceModal(null)}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleEvidenceUpload(showEvidenceModal)}
                  className="px-4 py-1.5 bg-sky-600 text-white rounded-lg font-semibold"
                >
                  Upload & Hash
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Appeal Modal */}
      {showAppealModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 text-xs">
            <h3 className="text-base font-bold text-slate-900 mb-2">Submit Claim Appeal</h3>
            <p className="text-slate-500 mb-4">Provide rationales and new evidence for the underwriter to review.</p>
            <div className="space-y-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Appeal Reason</label>
                <textarea
                  rows={3}
                  value={appealReason}
                  onChange={(e) => setAppealReason(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2"
                  placeholder="Explain why the initial rejection should be overturned..."
                />
              </div>
              <div className="flex justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAppealModal(null)}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleAppealSubmit(showAppealModal)}
                  className="px-4 py-1.5 bg-purple-600 text-white rounded-lg font-semibold"
                >
                  Submit Appeal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
