import React, { useState, useEffect } from 'react';
import { Lock, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { authService } from '../../services/authService';

export const ResetPassword = ({ onNavigate }) => {
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    setToken(params.get('token') || '');
    setEmail(params.get('email') || '');
  }, []);

  const hasValidParams = Boolean(token && email);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (password.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.resetPassword({
        email,
        token,
        password,
        confirmPassword
      });
      setSuccessMsg(
        res.message || 'Your password has been updated. You can now log in with your new password.'
      );
    } catch (err) {
      setError(err.message || 'This reset link is invalid or has expired.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      sectionLabel="Reset Password"
      heading="Choose a new password"
      subheading={
        email
          ? `Set a new password for ${email}. Existing active sessions will be signed out for security.`
          : 'Create a strong new password for your Sahulat account.'
      }
      maxWidthClass="max-w-md"
      onNavigate={onNavigate}
    >
      {!hasValidParams && !successMsg ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              This password reset link is incomplete or invalid. Please request a fresh password reset email.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/forgot-password')}
            className="primary-action w-full bg-stone-900 hover:bg-stone-800 text-white font-semibold py-3 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Request New Reset Link</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : successMsg ? (
        <div className="space-y-5">
          <div
            role="status"
            id="reset-password-success"
            className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-start gap-2.5 leading-relaxed"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            id="btn-reset-to-login"
            onClick={() => onNavigate('/login')}
            className="primary-action w-full bg-stone-900 hover:bg-stone-800 text-white font-semibold py-3 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Continue to Login</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <AuthInput
            id="reset-new-password"
            label="New Password"
            icon={Lock}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 chars"
            autoComplete="new-password"
            showPasswordToggle
            passwordVisible={showPassword}
            onTogglePassword={() => setShowPassword((prev) => !prev)}
            required
          />

          <AuthInput
            id="reset-confirm-password"
            label="Confirm New Password"
            icon={Lock}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repeat new password"
            autoComplete="new-password"
            showPasswordToggle
            passwordVisible={showConfirm}
            onTogglePassword={() => setShowConfirm((prev) => !prev)}
            required
          />

          <button
            type="submit"
            id="btn-reset-submit"
            disabled={isSubmitting}
            className="primary-action w-full bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white font-semibold py-3 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{isSubmitting ? 'Updating password...' : 'Update Password'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </AuthLayout>
  );
};
