import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Sparkles,
  Wrench,
  Lock,
  Mail,
  ArrowRight,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { useOps } from '../../context/OpsContext';
import { OpsStaffRole } from '../../services/opsService';

interface StaffAuthGateProps {
  allowedRoles: OpsStaffRole[];
  title?: string;
  subtitle?: string;
}

export const StaffAuthGate: React.FC<StaffAuthGateProps> = ({
  allowedRoles,
  title,
  subtitle,
}) => {
  const { directory, loadingOps, loginStaff, refreshDirectory } = useOps();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredDirectory = directory.filter(
    (entry) => entry.active && allowedRoles.includes(entry.role),
  );

  useEffect(() => {
    refreshDirectory();
  }, [refreshDirectory]);

  const selectedEntry = filteredDirectory.find(
    (entry) => entry.email.toLowerCase() === email.trim().toLowerCase(),
  );

  const handleSelectAccount = (entryEmail: string, hasPassword: boolean) => {
    setEmail(entryEmail);
    setMode(hasPassword ? 'login' : 'setup');
    setPassword('');
    setConfirmPassword('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Please enter your staff email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (mode === 'setup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const account = await loginStaff(email.trim(), password, mode);
      if (!allowedRoles.includes(account.role)) {
        setError(
          `Signed in as ${account.role}, which does not match this portal. Please use an authorized account.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const roleIcon = (role: OpsStaffRole) => {
    if (role === 'admin') return <ShieldCheck className="w-4 h-4 text-sky-700" />;
    if (role === 'cleaner') return <Sparkles className="w-4 h-4 text-[#bd6257]" />;
    return <Wrench className="w-4 h-4 text-amber-700" />;
  };

  const roleLabel = (role: OpsStaffRole) => {
    if (role === 'admin') return 'Property Manager';
    if (role === 'cleaner') return 'Active Cleaner';
    return 'Maintenance Tech';
  };

  return (
    <div className="max-w-3xl mx-auto py-8">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-sky-950 text-white px-6 py-6 sm:px-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-sky-800 flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-sky-100" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">
                {title || 'Operations & Field Staff Sign In'}
              </h2>
              <p className="text-sm text-sky-200">
                {subtitle ||
                  'Authenticated session for property managers, active cleaners, and maintenance technicians.'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Account Directory Picker */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Authorized Accounts
              </h3>
              <span className="text-xs text-slate-400">
                {loadingOps ? 'Loading...' : `${filteredDirectory.length} active`}
              </span>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {filteredDirectory.map((entry) => {
                const isSelected =
                  entry.email.toLowerCase() === email.trim().toLowerCase();
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectAccount(entry.email, entry.hasPassword)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      isSelected
                        ? 'border-sky-700 bg-sky-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {roleIcon(entry.role)}
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {entry.name}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                          entry.hasPassword
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-[#fbf1ef] text-[#b8594e]'
                        }`}
                      >
                        {entry.hasPassword ? 'Active' : 'Set Password'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-1">{entry.email}</p>
                    <div className="flex items-center justify-between mt-1.5 text-[11px] text-slate-500">
                      <span>{roleLabel(entry.role)}</span>
                      {entry.specialty && (
                        <span className="text-sky-800 font-medium truncate max-w-[130px]">
                          {entry.specialty}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
              {!loadingOps && filteredDirectory.length === 0 && (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">
                  No active accounts found for this portal yet.
                </div>
              )}
            </div>
          </div>

          {/* Sign-In / First-Time Setup Form */}
          <div className="lg:col-span-7">
            <div className="flex items-center gap-2 mb-5 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('setup');
                  setError(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'setup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                First-Time Password Setup
              </button>
            </div>

            {selectedEntry && !selectedEntry.hasPassword && mode === 'login' && (
              <div className="mb-4 p-3 rounded-xl bg-[#fbf1ef] border border-[#ebd2ce] text-xs text-[#9c453b] flex items-start gap-2">
                <UserCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">{selectedEntry.name}</span> has not set a
                  password yet. Switch to{' '}
                  <button
                    type="button"
                    onClick={() => setMode('setup')}
                    className="underline font-semibold"
                  >
                    First-Time Password Setup
                  </button>{' '}
                  to activate this login.
                </div>
              </div>
            )}

            {mode === 'setup' && (
              <div className="mb-4 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-sky-700" />
                <div>
                  Create your own password (minimum 8 characters) to activate your account.
                  Passwords are salted and hashed securely on the server.
                </div>
              </div>
            )}

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Staff Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@ocrentalpro.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-700 focus:border-sky-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {mode === 'setup' ? 'Create Password (8+ characters)' : 'Password'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter at least 8 characters"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-700 focus:border-sky-700"
                  />
                </div>
              </div>

              {mode === 'setup' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-700 focus:border-sky-700"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <span>
                  {submitting
                    ? 'Verifying...'
                    : mode === 'setup'
                    ? 'Activate Account & Sign In'
                    : 'Sign In to Portal'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
