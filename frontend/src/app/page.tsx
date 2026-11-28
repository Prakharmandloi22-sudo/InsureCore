'use client';

import React, { useEffect, useState } from 'react';
import { Header } from '@/components/Header';
import { PolicyholderPortal } from '@/components/PolicyholderPortal';
import { AgentPortal } from '@/components/AgentPortal';
import { UnderwriterPortal } from '@/components/UnderwriterPortal';
import { ClaimsOfficerPortal } from '@/components/ClaimsOfficerPortal';
import { FinancePortal } from '@/components/FinancePortal';
import { AdminPortal } from '@/components/AdminPortal';
import { api } from '@/lib/api';
import { User, Policy, Claim, Product, Quote, Settlement, AuditLog } from '@/lib/types';
import { UserCheck, ShieldAlert, Award, FileSpreadsheet, DollarSign, Database } from 'lucide-react';

export default function Home() {
  const [personas, setPersonas] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<string>('policyholder');

  const [policies, setPolicies] = useState<Policy[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [analyticsSummary, setAnalyticsSummary] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    try {
      const [plist, clist, prodList, qlist, slist, alogs, summary] = await Promise.all([
        api.getPolicies().catch(() => []),
        api.getClaims().catch(() => []),
        api.getProducts().catch(() => []),
        api.getQuotes().catch(() => []),
        api.getSettlements().catch(() => []),
        api.getAuditLogs().catch(() => []),
        api.getAnalyticsSummary().catch(() => null),
      ]);
      setPolicies(plist);
      setClaims(clist);
      setProducts(prodList);
      setQuotes(qlist);
      setSettlements(slist);
      setAuditLogs(alogs);
      setAnalyticsSummary(summary);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelectPersona = async (email: string) => {
    setIsLoading(true);
    try {
      const res = await api.login(email);
      setCurrentUser(res.user);
      setActiveTab(res.user.role);
      await loadData();
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const p = await api.getPersonas();
        setPersonas(p);
        // Default login as Policyholder Sarah Jenkins
        const defaultEmail = p[5]?.email || 'policyholder1@insurecore.io';
        await handleSelectPersona(defaultEmail);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, []);

  const roleTabs = [
    { id: 'policyholder', label: 'Policyholder Portal', icon: UserCheck },
    { id: 'agent', label: 'Agent Workflow', icon: Award },
    { id: 'underwriter', label: 'Underwriter Console', icon: ShieldAlert },
    { id: 'claims_officer', label: 'Claims Adjudication', icon: FileSpreadsheet },
    { id: 'finance_officer', label: 'Finance Settlement', icon: DollarSign },
    { id: 'admin', label: 'Administrator & Audit', icon: Database },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans">
      <Header
        currentUser={currentUser}
        personas={personas}
        onSelectPersona={handleSelectPersona}
        onRefresh={loadData}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        {/* Role Navigation Pills */}
        <div className="flex flex-wrap gap-2 mb-8 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
          {roleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-md shadow-sky-100'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab View */}
        {isLoading ? (
          <div className="text-center py-20 text-slate-400 text-sm">Loading InsureCore environment...</div>
        ) : (
          <>
            {activeTab === 'policyholder' && (
              <PolicyholderPortal
                policies={policies}
                claims={claims}
                products={products}
                onReload={loadData}
              />
            )}
            {activeTab === 'agent' && (
              <AgentPortal
                quotes={quotes}
                products={products}
                onReload={loadData}
              />
            )}
            {activeTab === 'underwriter' && (
              <UnderwriterPortal
                policies={policies}
                products={products}
                onReload={loadData}
              />
            )}
            {activeTab === 'claims_officer' && (
              <ClaimsOfficerPortal
                claims={claims}
                onReload={loadData}
              />
            )}
            {activeTab === 'finance_officer' && (
              <FinancePortal
                claims={claims}
                settlements={settlements}
                onReload={loadData}
              />
            )}
            {activeTab === 'admin' && (
              <AdminPortal
                auditLogs={auditLogs}
                analyticsSummary={analyticsSummary}
                onReload={loadData}
              />
            )}
          </>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
        InsureCore Digital Insurance Policy, Underwriting & Claims Management Platform &copy; 2026. Orion Technical Evaluation.
      </footer>
    </div>
  );
}
