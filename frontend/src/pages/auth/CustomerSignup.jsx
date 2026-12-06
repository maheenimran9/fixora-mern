import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Phone,
  Lock,
  MapPin,
  Building2,
  ArrowRight,
  AlertCircle
} from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';

export const CustomerSignup = ({ onNavigate }) => {
  const { user, isAuthenticated, isLoading, registerCustomer } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    city: '',
    area: '',
    password: '',
    confirmPassword: '',
    termsAccepted: false
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated && user && onNavigate) {
      onNavigate(getDashboardPathForUser(user), { replace: true });
    }
  }, [isLoading, isAuthenticated, user, onNavigate]);

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Full name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (form.phone.trim().length < 7) {
      next.phone = 'Please enter a valid phone number (e.g. 0300-1234567).';
    }
    if (form.password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }
    if (form.password !== form.confirmPassword) {
      next.confirmPassword = 'Passwords do not match.';
    }
    if (!form.termsAccepted) {
      next.termsAccepted = 'Please accept the Terms & Conditions to continue.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const result = await registerCustomer({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        area: form.area.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        termsAccepted: form.termsAccepted
      });
      onNavigate(
        `/verify-email?email=${encodeURIComponent(result.email || form.email.trim())}&role=Customer`
      );
    } catch (err) {
      setServerError(err.message || 'Unable to create customer account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      sectionLabel="Customer Registration"
      heading="Create your Customer account"
      subheading="Find verified neighborhood providers, schedule visits with transparent pricing, and manage your bookings."
      maxWidthClass="max-w-xl"
      onNavigate={onNavigate}
    >
      {/* Account Type Switcher */}
      <div className="grid grid-cols-2 p-1 bg-stone-100 rounded-xl border border-stone-200/80 mb-6">
        <button
          type="button"
          id="switch-customer-signup"
          className="py-2 px-3 rounded-lg text-xs font-bold bg-white text-stone-900 shadow-2xs cursor-pointer"
        >
          Customer Registration
        </button>
        <button
          type="button"
          id="switch-provider-signup"
          onClick={() => onNavigate('/signup/provider')}
          className="py-2 px-3 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer"
        >
          Provider Registration
        </button>
      </div>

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
          id="customer-name"
          label="Full Name"
          icon={User}
          value={form.name}
          onChange={(e) => {
            setForm({ ...form, name: e.target.value });
            if (errors.name) setErrors({ ...errors, name: '' });
          }}
          placeholder="Ayesha Khan"
          autoComplete="name"
          error={errors.name}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <AuthInput
            id="customer-email"
            label="Email Address"
            type="email"
            icon={Mail}
            value={form.email}
            onChange={(e) => {
              setForm({ ...form, email: e.target.value });
              if (errors.email) setErrors({ ...errors, email: '' });
            }}
            placeholder="ayesha@example.com"
            autoComplete="email"
            error={errors.email}
            required
          />

          <AuthInput
            id="customer-phone"
            label="Phone Number"
            type="tel"
            icon={Phone}
            value={form.phone}
            onChange={(e) => {
              setForm({ ...form, phone: e.target.value });
              if (errors.phone) setErrors({ ...errors, phone: '' });
            }}
            placeholder="0300-1234567"
            autoComplete="tel"
            error={errors.phone}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <AuthInput
            id="customer-city"
            label="City"
            icon={Building2}
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            placeholder="Lahore"
            rightHint={<span className="text-[11px] text-stone-400">Optional</span>}
          />

          <AuthInput
            id="customer-area"
            label="Area / Neighborhood"
            icon={MapPin}
            value={form.area}
            onChange={(e) => setForm({ ...form, area: e.target.value })}
            placeholder="DHA Phase 5"
            rightHint={<span className="text-[11px] text-stone-400">Optional</span>}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <AuthInput
            id="customer-password"
            label="Password"
            icon={Lock}
            value={form.password}
            onChange={(e) => {
              setForm({ ...form, password: e.target.value });
              if (errors.password) setErrors({ ...errors, password: '' });
            }}
            placeholder="Minimum 8 chars"
            autoComplete="new-password"
            showPasswordToggle
            passwordVisible={showPassword}
            onTogglePassword={() => setShowPassword((prev) => !prev)}
            error={errors.password}
            required
          />

          <AuthInput
            id="customer-confirm-password"
            label="Confirm Password"
            icon={Lock}
            value={form.confirmPassword}
            onChange={(e) => {
              setForm({ ...form, confirmPassword: e.target.value });
              if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: '' });
            }}
            placeholder="Repeat password"
            autoComplete="new-password"
            showPasswordToggle
            passwordVisible={showConfirmPassword}
            onTogglePassword={() => setShowConfirmPassword((prev) => !prev)}
            error={errors.confirmPassword}
            required
          />
        </div>

        <div className="pt-1">
          <label className="inline-flex items-start gap-2.5 cursor-pointer select-none">
            <input
              id="customer-terms"
              type="checkbox"
              checked={form.termsAccepted}
              onChange={(e) => {
                setForm({ ...form, termsAccepted: e.target.checked });
                if (errors.termsAccepted) setErrors({ ...errors, termsAccepted: '' });
              }}
              className="w-4 h-4 mt-0.5 rounded border-stone-300 text-stone-900 focus:ring-stone-900 cursor-pointer"
            />
            <span className="text-xs text-stone-600 leading-relaxed">
              I agree to the <strong className="text-stone-900">Terms &amp; Conditions</strong> and Sahulat homeowner service guidelines.
            </span>
          </label>
          {errors.termsAccepted && (
            <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
              {errors.termsAccepted}
            </p>
          )}
        </div>

        <button
          type="submit"
          id="btn-customer-signup-submit"
          disabled={isSubmitting}
          className="primary-action w-full bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white font-semibold py-3 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer mt-2"
        >
          <span>{isSubmitting ? 'Sending verification code...' : 'Create Customer Account'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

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
