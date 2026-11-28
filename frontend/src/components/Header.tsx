import React from 'react';
import { User } from '../lib/types';
import { Shield, Users, RefreshCw } from 'lucide-react';

interface HeaderProps {
  currentUser: User | null;
  personas: User[];
  onSelectPersona: (email: string) => void;
  onRefresh: () => void;
}

export const Header: React.FC<HeaderProps> = ({ currentUser, personas, onSelectPersona, onRefresh }) => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex items-center space-x-3">
            <div className="bg-sky-600 p-2 rounded-xl text-white shadow-md shadow-sky-100">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-bold bg-gradient-to-r from-sky-600 to-indigo-700 bg-clip-text text-transparent">
                InsureCore
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded">
                Enterprise v1.0
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <button
              onClick={onRefresh}
              className="p-2 text-slate-500 hover:text-sky-600 hover:bg-slate-50 rounded-lg transition"
              title="Refresh Data"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            {/* Persona Switcher Dropdown */}
            <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-sm">
              <Users className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-medium text-slate-500 hidden md:inline">Switch Persona:</span>
              <select
                className="bg-transparent font-medium text-slate-800 focus:outline-none cursor-pointer"
                value={currentUser?.email || ''}
                onChange={(e) => onSelectPersona(e.target.value)}
              >
                {personas.map((p) => (
                  <option key={p.id} value={p.email}>
                    {p.full_name} ({p.role.replace(/_/g, ' ')})
                  </option>
                ))}
              </select>
            </div>

            {currentUser && (
              <div className="text-right hidden sm:block">
                <div className="text-xs font-bold text-slate-900">{currentUser.full_name}</div>
                <div className="text-[11px] font-semibold text-sky-600 capitalize">
                  {currentUser.role.replace(/_/g, ' ')}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
