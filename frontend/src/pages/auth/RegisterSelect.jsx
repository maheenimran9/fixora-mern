import React, { useEffect } from 'react';
import { User, Briefcase, ArrowRight, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';

export const RegisterSelect = ({ onNavigate }) => {
  const { user, isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && isAuthenticated && user && onNavigate) {
      onNavigate(getDashboardPathForUser(user), { replace: true });
    }
  }, [isLoading, isAuthenticated, user, onNavigate]);

  return (
    <AuthLayout
      sectionLabel="Create Account"
      heading="Choose how you use Sahulat"
      subheading="Select Customer or Service Provider registration below. Both accounts verify their email before gaining access."
      maxWidthClass="max-w-lg"
      onNavigate={onNavigate}
    >
      <div className="space-y-3.5">
        {/* Option A: Customer Account */}
        <button
          type="button"
          id="btn-select-customer"
          onClick={() => onNavigate('/signup/customer')}
          className="surface-card w-full text-left p-5 rounded-2xl border border-stone-200 bg-[#faf9f6] hover:bg-white hover:border-stone-900 transition-all group cursor-pointer"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-stone-900 text-white flex items-center justify-center shrink-0">
                <User className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-base font-extrabold text-stone-900">
                  Register as a Customer
                </div>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                  Find services, book trusted providers for home repairs, tutoring, or medical visits, and manage your bookings.
                </p>
                <div className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Active immediately after email verification</span>
                </div>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-stone-400 group-hover:text-stone-900 group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
              aria-hidden="true"
            />
          </div>
        </button>

        {/* Option B: Service Provider Account */}
        <button
          type="button"
          id="btn-select-provider"
          onClick={() => onNavigate('/signup/provider')}
          className="surface-card w-full text-left p-5 rounded-2xl border border-stone-200 bg-[#faf9f6] hover:bg-white hover:border-stone-900 transition-all group cursor-pointer"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-800 text-white flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-base font-extrabold text-stone-900">
                  Register as a Service Provider
                </div>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                  Become a verified Sahulat service provider, receive neighborhood bookings, and track your service requests.
                </p>
                <div className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Email verification + Admin approval required</span>
                </div>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-stone-400 group-hover:text-stone-900 group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
              aria-hidden="true"
            />
          </div>
        </button>
      </div>

      <div className="mt-6 pt-5 border-t border-stone-200 text-center">
        <p className="text-sm text-stone-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-bold text-stone-900 hover:text-emerald-800 underline underline-offset-4 cursor-pointer"
          >
            Login
          </button>
        </p>
      </div>
    </AuthLayout>
  );
};
