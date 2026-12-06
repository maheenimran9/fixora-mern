import React, { useState, useEffect } from 'react';
import { Mail, Lock, ArrowRight, AlertCircle } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';

export const Login = ({ onNavigate }) => {
  const { user, isAuthenticated, isLoading, login } = useAuth();
  const [form, setForm] = useState({
    email: '',
    password: '',
    rememberMe: false
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated && user && onNavigate) {
      onNavigate(getDashboardPathForUser(user), { replace: true });
    }
  }, [isLoading, isAuthenticated, user, onNavigate]);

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

  return (
    <AuthLayout
      sectionLabel="Member Login"
      heading="Sign in to Sahulat"
      subheading="Find trusted services, manage your bookings, or check your provider requests from your account portal."
      maxWidthClass="max-w-md"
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
        />

        <div className="flex items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              id="login-remember"
              type="checkbox"
              checked={form.rememberMe}
              onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })}
              className="w-4 h-4 rounded border-stone-300 text-stone-900 focus:ring-stone-900 cursor-pointer"
            />
            <span className="text-xs font-medium text-stone-700">Remember me</span>
          </label>

          <button
            type="button"
            id="btn-forgot-password"
            onClick={() => onNavigate('/forgot-password')}
            className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 hover:underline cursor-pointer"
          >
            Forgot password?
          </button>
        </div>

        <button
          type="submit"
          id="btn-login-submit"
          disabled={isSubmitting}
          className="primary-action w-full bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white font-semibold py-3 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer mt-2"
        >
          <span>{isSubmitting ? 'Signing in...' : 'Login'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-stone-200 text-center">
        <p className="text-sm text-stone-600">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            id="link-to-signup"
            onClick={() => onNavigate('/signup')}
            className="font-bold text-stone-900 hover:text-emerald-800 underline underline-offset-4 cursor-pointer"
          >
            Create an account
          </button>
        </p>
      </div>
    </AuthLayout>
  );
};
