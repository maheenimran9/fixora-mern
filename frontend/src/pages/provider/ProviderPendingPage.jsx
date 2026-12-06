import React, { useState, useEffect } from 'react';
import {
  Clock,
  RefreshCw,
  LogOut,
  Briefcase,
  MapPin,
  FileBadge2,
  ShieldCheck
} from 'lucide-react';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';
import { useSocket } from '../../hooks/useSocket';
import { authService } from '../../services/authService';

export const ProviderPendingPage = ({ onNavigate }) => {
  const { user, logout, reloadUser } = useAuth();
  useSocket();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  useEffect(() => {
    if (user && user.role === 'Provider' && user.approvalStatus !== 'Pending') {
      onNavigate(getDashboardPathForUser(user), { replace: true });
    }
  }, [user, onNavigate]);

  if (!user) return null;

  const handleRefreshStatus = async () => {
    setIsRefreshing(true);
    setStatusNote('');
    try {
      const updated = await reloadUser();
      if (updated.approvalStatus === 'Approved') {
        onNavigate('/provider/dashboard', { replace: true });
        return;
      }
      if (updated.approvalStatus === 'Rejected') {
        onNavigate('/provider/status', { replace: true });
        return;
      }
      await authService.getProviderStatus();
      setStatusNote('Your application is still under review by a Sahulat Admin.');
    } catch {
      setStatusNote('Unable to check status right now. Please try again shortly.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    onNavigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex flex-col">
      <header className="bg-white border-b border-[#EAECEF]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0B6E4F] text-white flex items-center justify-center font-extrabold text-base">
              S
            </div>
            <div className="text-left">
              <div className="text-sm font-extrabold text-slate-900 leading-none">Sahulat</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Partner Onboarding</div>
            </div>
          </button>

          <button
            type="button"
            id="btn-portal-logout"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-[#EAECEF] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <section className="flex-1 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-6 sm:p-8 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#EAECEF]">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-700 mb-2">
                  Application Status • Pending Approval
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {user.businessName || user.name}
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Registered email: <strong className="text-slate-900">{user.email}</strong>
                </p>
              </div>
            </div>

          <div
            id="provider-pending-notice"
            className="mt-6 p-5 rounded-xl bg-amber-50/80 border border-amber-200 flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-amber-950">
                Your provider application is awaiting Admin review
              </h2>
              <p className="text-xs text-amber-900/90 mt-1.5 leading-relaxed">
                Your email has been verified. Until a Sahulat Admin approves your credentials, customer bookings and job requests remain locked. You will receive an email notification as soon as your profile is reviewed.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
            <div className="p-4 rounded-xl bg-[#faf9f6] border border-stone-200/80">
              <div className="text-xs font-semibold text-stone-500 mb-1 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>Service Category</span>
              </div>
              <div className="text-sm font-bold text-stone-900">
                {user.serviceCategory || 'Service Provider'}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#faf9f6] border border-stone-200/80">
              <div className="text-xs font-semibold text-stone-500 mb-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-stone-700" aria-hidden="true" />
                <span>Coverage Area</span>
              </div>
              <div className="text-sm font-bold text-stone-900">
                {user.area && user.city ? `${user.area}, ${user.city}` : 'Assigned'}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#faf9f6] border border-stone-200/80">
              <div className="text-xs font-semibold text-stone-500 mb-1 flex items-center gap-1.5">
                <FileBadge2 className="w-3.5 h-3.5 text-stone-700" aria-hidden="true" />
                <span>Document Reference</span>
              </div>
              <div className="text-sm font-bold text-stone-900 font-mono">
                {user.documentReference || 'Submitted'}
              </div>
            </div>
          </div>

          {statusNote && (
            <p className="mt-4 text-xs font-medium text-stone-700">{statusNote}</p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-stone-200/80">
            <div className="inline-flex items-center gap-2 text-xs text-stone-600">
              <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>Real-time updates active when Admin reviews your profile</span>
            </div>

            <button
              type="button"
              id="btn-refresh-provider-status"
              disabled={isRefreshing}
              onClick={handleRefreshStatus}
              className="inline-flex items-center gap-2 bg-[#0B6E4F] hover:bg-[#08553D] disabled:opacity-60 text-white text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRefreshing ? 'Checking status...' : 'Refresh Application Status'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
    </div>
  );
};
