import React, { useEffect } from 'react';
import { XCircle, Clock, CheckCircle2, LogOut, Briefcase, MapPin } from 'lucide-react';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';
import { useSocket } from '../../hooks/useSocket';

export const ProviderStatusPage = ({ onNavigate }) => {
  const { user, logout } = useAuth();
  useSocket();

  useEffect(() => {
    if (user && user.role === 'Provider' && user.approvalStatus === 'Approved') {
      onNavigate(getDashboardPathForUser(user), { replace: true });
    }
  }, [user, onNavigate]);

  if (!user) return null;

  const isRejected = user.approvalStatus === 'Rejected';
  const isApproved = user.approvalStatus === 'Approved';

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
              <div className="text-[11px] text-slate-500 mt-0.5">Partner Application Status</div>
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
        <div className="max-w-3xl mx-auto">
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-6 sm:p-8 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#EAECEF]">
              <div>
                <div
                  className={`text-[11px] font-bold uppercase tracking-[0.12em] mb-2 ${
                    isRejected
                      ? 'text-rose-700'
                      : isApproved
                        ? 'text-[#0B6E4F]'
                        : 'text-amber-700'
                  }`}
                >
                  Provider Application Status • {user.approvalStatus}
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {user.businessName || user.name}
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Applicant: <strong className="text-slate-900">{user.name}</strong> ({user.email})
                </p>
              </div>
            </div>

          {isRejected ? (
            <div
              id="provider-rejected-notice"
              className="mt-6 p-5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3.5"
            >
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <XCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-rose-950">
                  Your provider application was not approved
                </h2>
                <p className="text-xs text-rose-900 mt-1.5 leading-relaxed">
                  <strong>Reviewer Reason:</strong>{' '}
                  {user.rejectionReason ||
                    'Submitted business or identification references could not be verified.'}
                </p>
                <p className="text-xs text-rose-800 mt-2">
                  Provider booking routes remain restricted while your application status is Rejected.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-6 p-5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3.5">
              {isApproved ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <h2 className="text-sm font-extrabold text-stone-900">
                  Status: {user.approvalStatus}
                </h2>
                <p className="text-xs text-stone-700 mt-1">
                  Check back shortly or contact Sahulat onboarding support if you have updated documents.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
            <div className="p-4 rounded-xl bg-[#faf9f6] border border-stone-200/80">
              <div className="text-xs font-semibold text-stone-500 mb-1 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-stone-700" aria-hidden="true" />
                <span>Service Category</span>
              </div>
              <div className="text-sm font-bold text-stone-900">{user.serviceCategory}</div>
            </div>

            <div className="p-4 rounded-xl bg-[#faf9f6] border border-stone-200/80">
              <div className="text-xs font-semibold text-stone-500 mb-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-stone-700" aria-hidden="true" />
                <span>Location</span>
              </div>
              <div className="text-sm font-bold text-stone-900">
                {user.area}, {user.city}
              </div>
            </div>
          </div>
          </div>
        </div>
      </section>
    </div>
  );
};
