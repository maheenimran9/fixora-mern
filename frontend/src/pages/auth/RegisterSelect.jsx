import React, { useEffect } from 'react';
import { User, Briefcase, ArrowRight } from 'lucide-react';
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
      heading="Create Account"
      maxWidth="max-w-lg"
      onNavigate={onNavigate}
    >
      <div className="space-y-3.5">
        <button
          type="button"
          id="btn-select-customer"
          onClick={() => onNavigate('/signup/customer')}
          className="surface-card w-full text-left p-5 rounded-2xl border border-stone-200 bg-[#faf9f6] hover:bg-white hover:border-stone-900 transition-all group cursor-pointer"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-stone-900 text-white flex items-center justify-center shrink-0">
                <User className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-sm sm:text-base font-extrabold text-stone-900">
                  Customer Account
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  Book verified pros and track services
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-stone-400 group-hover:text-stone-900 group-hover:translate-x-0.5 transition-all shrink-0"
              aria-hidden="true"
            />
          </div>
        </button>

        <button
          type="button"
          id="btn-select-provider"
          onClick={() => onNavigate('/signup/provider')}
          className="surface-card w-full text-left p-5 rounded-2xl border border-stone-200 bg-[#faf9f6] hover:bg-white hover:border-stone-900 transition-all group cursor-pointer"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-800 text-white flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-sm sm:text-base font-extrabold text-stone-900">
                  Service Provider
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  Offer home services and receive bookings
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-stone-400 group-hover:text-stone-900 group-hover:translate-x-0.5 transition-all shrink-0"
              aria-hidden="true"
            />
          </div>
        </button>
      </div>

      <div className="mt-6 pt-4 border-t border-stone-200/80 text-center">
        <p className="text-xs sm:text-sm text-stone-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="font-bold text-stone-900 hover:text-emerald-800 underline underline-offset-4 cursor-pointer"
          >
            Sign in
          </button>
        </p>
      </div>
    </AuthLayout>
  );
};
