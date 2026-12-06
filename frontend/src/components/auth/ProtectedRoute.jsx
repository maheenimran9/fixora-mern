import React, { useEffect } from 'react';
import { ShieldAlert, Lock, ArrowRight } from 'lucide-react';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';

export const ProtectedRoute = ({
  allowedRoles = [],
  allowedApprovalStatuses = [],
  onNavigate,
  children
}) => {
  const { user, isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated && onNavigate) {
      onNavigate('/login', { replace: true });
    }
  }, [isLoading, isAuthenticated, onNavigate]);

  const approvalBlocked =
    Boolean(user) &&
    user.role === 'Provider' &&
    allowedApprovalStatuses.length > 0 &&
    !allowedApprovalStatuses.includes(user.approvalStatus);

  useEffect(() => {
    if (!isLoading && isAuthenticated && approvalBlocked && onNavigate) {
      onNavigate(getDashboardPathForUser(user), { replace: true });
    }
  }, [isLoading, isAuthenticated, approvalBlocked, user, onNavigate]);

  if (isLoading) {
    return (
      <section className="min-h-[75vh] pt-28 pb-16 px-4 flex items-center justify-center bg-[#faf9f6]">
        <div className="bg-white border border-stone-200 rounded-2xl px-8 py-10 text-center max-w-sm w-full shadow-xs">
          <div className="w-8 h-8 border-2 border-stone-900 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-stone-800">
            Verifying your session...
          </p>
        </div>
      </section>
    );
  }

  if (!isAuthenticated) {
    return (
      <section className="min-h-[75vh] pt-28 pb-16 px-4 flex items-center justify-center bg-[#faf9f6]">
        <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center max-w-md w-full shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-stone-100 text-stone-800 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-extrabold text-stone-900 mb-2">
            Login required
          </h2>
          <p className="text-sm text-stone-600 mb-6">
            Please log in with an authorized Sahulat account to continue to this portal.
          </p>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('/login')}
            className="primary-action w-full bg-stone-900 hover:bg-stone-800 text-white font-semibold py-2.5 px-5 rounded-xl text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Go to Login</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const homePortal = getDashboardPathForUser(user);
    return (
      <section className="min-h-[75vh] pt-28 pb-16 px-4 flex items-center justify-center bg-[#faf9f6]">
        <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center max-w-md w-full shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-rose-700 mb-2">
            403 • Access Restricted
          </div>
          <h2 className="text-xl font-extrabold text-stone-900 mb-2">
            Role permission mismatch
          </h2>
          <p className="text-sm text-stone-600 mb-6 leading-relaxed">
            Your signed-in role (<strong className="text-stone-900">{user.role}</strong>) does not have access to this route.
          </p>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate(homePortal)}
            className="primary-action w-full bg-stone-900 hover:bg-stone-800 text-white font-semibold py-2.5 px-5 rounded-xl text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Return to {user.role} Portal</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  if (approvalBlocked) {
    return (
      <section className="min-h-[75vh] pt-28 pb-16 px-4 flex items-center justify-center bg-[#faf9f6]">
        <div className="bg-white border border-stone-200 rounded-2xl px-8 py-10 text-center max-w-sm w-full shadow-xs">
          <div className="w-8 h-8 border-2 border-stone-900 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-stone-800">
            Redirecting to your application status...
          </p>
        </div>
      </section>
    );
  }

  return <>{children}</>;
};
