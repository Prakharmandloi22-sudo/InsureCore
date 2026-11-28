'use client';

import React from 'react';
import { Shield, UserCheck, ChevronDown, CheckCircle2, FileText, ClipboardList, Coins, BarChart3, History } from 'lucide-react';
import { User } from '../lib/types';

interface NavbarProps {
  activeUser: User | null;
  personas: User[];
  onSelectPersona: (persona: User) => void;
  activeTab: string;
  onSelectTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeUser,
  personas,
  onSelectPersona,
  activeTab,
  onSelectTab,
}) => {
  const [dropdownOpen, setDropdownOpen] = React.useState(false);

  const roleColors: Record<string, string> = {
    policyholder: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    agent: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    underwriter: 'bg-purple-100 text-purple-700 border-purple-200',
    claims_officer: 'bg-blue-100 text-blue-700 border-blue-200',
    finance_officer: 'bg-amber-100 text-amber-700 border-amber-200',
    admin: 'bg-rose-100 text-rose-700 border-rose-200',
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Shield },
    { id: 'policies', label: 'Policies', icon: FileText },
    { id: 'claims', label: 'Claims', icon: ClipboardList },
    { id: 'quotes', label: 'Quote Builder', icon: FileText },
    { id: 'settlements', label: 'Settlements', icon: Coins, roles: ['finance_officer', 'admin', 'claims_officer'] },
    { id: 'analytics', label: 'Risk Analytics', icon: BarChart3, roles: ['admin', 'underwriter', 'claims_officer', 'finance_officer'] },
    { id: 'audit', label: 'Audit Trail', icon: History, roles: ['admin', 'underwriter', 'claims_officer', 'finance_officer'] },
  ];

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Platform Name */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => onSelectTab('dashboard')}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-700 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-slate-900">
                Insure<span className="text-blue-600">Core</span>
              </span>
              <span className="hidden sm:inline-block ml-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-600 rounded">
                Enterprise v1.0
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center space-x-1">
            {navItems.map((item) => {
              if (item.roles && activeUser && !item.roles.includes(activeUser.role)) {
                return null;
              }
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Persona Switcher Dropdown */}
          <div className="relative">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center space-x-2.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 transition-all text-left shadow-sm"
            >
              <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-semibold text-xs border border-slate-200">
                {activeUser?.full_name.charAt(0) || 'U'}
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-semibold text-slate-900 leading-tight">
                  {activeUser?.full_name || 'Select Role'}
                </div>
                <div className="flex items-center mt-0.5">
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded font-medium border ${
                      activeUser?.role ? roleColors[activeUser.role] : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {activeUser?.role.replace('_', ' ').toUpperCase()}
                  </span>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-3 py-2 border-b border-slate-100">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Role Simulation Switcher
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Switch user personas instantly to evaluate RBAC and workflow journeys.
                  </p>
                </div>
                <div className="max-h-72 overflow-y-auto py-1">
                  {personas.map((persona) => {
                    const isSelected = activeUser?.id === persona.id;
                    return (
                      <button
                        key={persona.id}
                        onClick={() => {
                          onSelectPersona(persona);
                          setDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-50 transition-colors ${
                          isSelected ? 'bg-blue-50/70' : ''
                        }`}
                      >
                        <div className="flex items-center space-x-2.5">
                          <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-xs font-medium text-slate-700">
                            {persona.full_name.charAt(0)}
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-slate-900">
                              {persona.full_name}
                            </div>
                            <span
                              className={`inline-block text-[9px] px-1 py-0.2 rounded font-medium border mt-0.5 ${
                                roleColors[persona.role] || 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {persona.role.replace('_', ' ').toUpperCase()}
                            </span>
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
