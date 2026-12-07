import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';
import { authService } from '../../services/authService';

export const Login = ({ onNavigate }) => {
  const { user, isAuthenticated, isLoading, login, bootstrapAdmin } = useAuth();
  const [form, setForm] = useState({
    email: '',
    password: '',
    rememberMe: false
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // One-time private first-run Super Admin bootstrap (only visible when zero admins exist)
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [showBootstrap, setShowBootstrap] = useState(false);
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '' });
  const [adminError, setAdminError] = useState('');
  const [adminSubmitting, setAdminSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated && user && onNavigate) {
      onNavigate(getDashboardPathForUser(user), { replace: true });
    }
  }, [isLoading, isAuthenticated, user, onNavigate]);

  useEffect(() => {
    let active = true;
    authService
      .getAdminBootstrapStatus()
      .then((res) => {
        if (active && res?.needsBootstrap) {
          setNeedsBootstrap(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const validate = () => {
    const nextErrors = {};
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!form.password) {
      nextErrors.password = 'Please enter your password.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const authenticatedUser = await login({
        email: form.email.trim(),
        password: form.password,
        rememberMe: form.rememberMe
      });
      onNavigate(getDashboardPathForUser(authenticatedUser));
    } catch (err) {
      if (err?.code === 'EMAIL_NOT_VERIFIED' || err?.data?.data?.requiresEmailVerification) {
        const targetEmail = err?.data?.data?.email || form.email.trim();
        onNavigate(
          `/verify-email?email=${encodeURIComponent(targetEmail)}&notice=unverified`
        );
        return;
      }
      setServerError(err.message || 'Invalid email or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBootstrapSubmit = async (e) => {
    e.preventDefault();
    setAdminError('');
    if (adminForm.name.trim().length < 2) {
      setAdminError('Enter your full name (e.g. Maheen Imran).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminForm.email.trim())) {
      setAdminError('Enter a valid email address.');
      return;
    }
    if (adminForm.password.length < 8) {
      setAdminError('Password must be at least 8 characters long.');
      return;
    }

    setAdminSubmitting(true);
    try {
      const res = await bootstrapAdmin({
        name: adminForm.name.trim(),
        email: adminForm.email.trim(),
        password: adminForm.password
      });
      setNeedsBootstrap(false);
      onNavigate(getDashboardPathForUser(res.user), { replace: true });
    } catch (err) {
      setAdminError(err.message || 'Could not initialize Super Admin account.');
    } finally {
      setAdminSubmitting(false);
    }
  };

  return (
    <AuthLayout
      heading="Sign in to Sahulat"
      maxWidth="max-w-md"
      onNavigate={onNavigate}
    >
      {serverError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <AuthInput
          id="login-email"
          label="Email Address"
          type="email"
          icon={Mail}
          value={form.email}
          onChange={(e) => {
            setForm({ ...form, email: e.target.value });
            if (errors.email) setErrors({ ...errors, email: '' });
          }}
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email}
          required
        />

        <AuthInput
          id="login-password"
          label="Password"
          icon={Lock}
          value={form.password}
          onChange={(e) => {
            setForm({ ...form, password: e.target.value });
            if (errors.password) setErrors({ ...errors, password: '' });
          }}
          placeholder="Enter your password"
          autoComplete="current-password"
          showPasswordToggle
          passwordVisible={showPassword}
          onTogglePassword={() => setShowPassword((prev) => !prev)}
          error={errors.password}
          required
          rightHint={
            <button
              type="button"
              id="btn-forgot-password"
              onClick={() => onNavigate('/forgot-password')}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 hover:underline underline-offset-4 cursor-pointer"
            >
              Forgot password?
            </button>
          }
        />

        <div className="flex items-center justify-between gap-3 pt-0.5">
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              id="login-remember"
              type="checkbox"
              checked={form.rememberMe}
              onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })}
              className="w-4 h-4 rounded border-stone-300 text-emerald-800 focus:ring-emerald-800 cursor-pointer"
            />
            <span className="text-xs font-medium text-stone-700">Keep me signed in</span>
          </label>
        </div>

        <button
          type="submit"
          id="btn-login-submit"
          disabled={isSubmitting}
          className="primary-action w-full bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white font-bold py-3 px-6 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
        >
          <span>{isSubmitting ? 'Signing in...' : 'Sign In'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-stone-200/80 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            id="link-to-customer-signup"
            onClick={() => onNavigate('/signup/customer')}
            className="py-2.5 px-3 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 hover:border-stone-900 text-xs font-bold text-stone-900 cursor-pointer transition-colors whitespace-nowrap"
          >
            Customer Sign Up
          </button>
          <button
            type="button"
            id="link-to-provider-signup"
            onClick={() => onNavigate('/signup/provider')}
            className="py-2.5 px-3 rounded-xl border border-stone-200 bg-[#faf9f6] hover:bg-stone-100 hover:border-stone-400 text-xs font-bold text-emerald-900 cursor-pointer transition-colors whitespace-nowrap"
          >
            Provider Sign Up
          </button>
        </div>
      </div>

      {needsBootstrap && (
        <div className="mt-5 pt-4 border-t border-stone-200/80">
          <button
            type="button"
            id="btn-toggle-admin-bootstrap"
            onClick={() => setShowBootstrap((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs font-semibold text-amber-950 cursor-pointer hover:bg-amber-50 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>Super Admin Setup</span>
            </span>
            {showBootstrap ? (
              <ChevronUp className="w-4 h-4 text-amber-700" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-amber-700" aria-hidden="true" />
            )}
          </button>

          {showBootstrap && (
            <form
              onSubmit={handleBootstrapSubmit}
              className="mt-3 p-4 rounded-xl bg-[#faf9f6] border border-stone-200 space-y-3"
              noValidate
            >
              {adminError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {adminError}
                </div>
              )}
              <AuthInput
                id="bootstrap-admin-name"
                label="Admin Full Name"
                icon={User}
                value={adminForm.name}
                onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                placeholder="Maheen Imran"
                required
              />
              <AuthInput
                id="bootstrap-admin-email"
                label="Admin Email"
                type="email"
                icon={Mail}
                value={adminForm.email}
                onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                placeholder="maheen@sahulat.pk"
                required
              />
              <AuthInput
                id="bootstrap-admin-password"
                label="Admin Password (min 8 chars)"
                type="password"
                icon={Lock}
                value={adminForm.password}
                onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                placeholder="Create a strong password"
                required
              />
              <button
                type="submit"
                disabled={adminSubmitting}
                className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {adminSubmitting ? 'Creating Admin...' : 'Initialize Super Admin'}
              </button>
            </form>
          )}
        </div>
      )}
    </AuthLayout>
  );
};
