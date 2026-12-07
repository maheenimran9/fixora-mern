import React, { useState, useEffect } from 'react';
import {
  Mail,
  KeyRound,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { AuthInput } from '../../components/auth/AuthInput';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';

export const VerifyEmail = ({ onNavigate }) => {
  const { verifyEmail, resendVerification } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const emailParam = params.get('email') || '';
    const noticeParam = params.get('notice') || '';
    if (emailParam) setEmail(emailParam);
    if (noticeParam === 'unverified') {
      setNotice('Please verify your email with the 6-digit code sent to your inbox.');
    } else if (emailParam) {
      setNotice(`6-digit code sent to ${emailParam}.`);
    }

    try {
      window.sessionStorage.removeItem('sahulat_sandbox_otp_preview');
    } catch {
      // ignore storage issues
    }
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter the email address you registered with.');
      return;
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await verifyEmail({ email: cleanEmail, code: cleanCode });
      setSuccessMsg(data.message || 'Email verified successfully!');
      const nextPath = getDashboardPathForUser(data.user);
      setTimeout(() => {
        onNavigate(nextPath, { replace: true });
      }, 600);
    } catch (err) {
      setError(err.message || 'Verification failed. Please check the code and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setSuccessMsg('');
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter your registered email address first so we can resend your code.');
      return;
    }

    setIsResending(true);
    try {
      const res = await resendVerification({ email: cleanEmail });
      setSuccessMsg(res.message || 'A new 6-digit verification code has been sent to your email.');
      setCooldown(60);
    } catch (err) {
      setError(err.message || 'Could not resend verification code.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AuthLayout
      heading="Verify your email"
      maxWidth="max-w-md"
      onNavigate={onNavigate}
    >
      {notice && !error && !successMsg && (
        <div
          role="status"
          className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-start gap-2.5"
        >
          <Mail className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <AuthInput
          id="verify-email-input"
          label="Email Address"
          type="email"
          icon={Mail}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />

        <div>
          <label
            htmlFor="verify-otp-code"
            className="block text-xs font-semibold text-stone-800 mb-1.5"
          >
            6-Digit Verification Code <span className="text-rose-600">*</span>
          </label>
          <div className="relative">
            <KeyRound
              className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="verify-otp-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter 6-digit code"
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-300/90 hover:border-stone-400 focus:border-stone-900 focus:ring-2 focus:ring-stone-900/10 focus:outline-hidden bg-white text-base font-bold tracking-[0.28em] text-stone-900 placeholder:text-stone-400 placeholder:tracking-normal placeholder:font-normal placeholder:text-sm font-mono transition-all duration-150"
              required
            />
          </div>
          <p className="mt-1.5 text-xs text-stone-500">
            Codes expire after 10 minutes. Didn&apos;t receive it? Check spam or click resend below.
          </p>
        </div>

        <button
          type="submit"
          id="btn-verify-email-submit"
          disabled={isSubmitting}
          className="primary-action w-full bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white font-bold py-3.5 px-6 rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>{isSubmitting ? 'Verifying code...' : 'Verify Email & Continue'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <button
          type="button"
          id="btn-resend-otp"
          disabled={isResending || cooldown > 0}
          onClick={handleResend}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-950 disabled:text-stone-400 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>
            {cooldown > 0
              ? `Resend code in ${cooldown}s`
              : isResending
                ? 'Sending email...'
                : 'Resend verification code'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/login')}
          className="text-xs font-semibold text-stone-600 hover:text-stone-900 underline underline-offset-4 cursor-pointer"
        >
          Back to Sign In
        </button>
      </div>
    </AuthLayout>
  );
};
