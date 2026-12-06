import React, { useState, useEffect } from 'react';
import { User, Lock, CheckCircle2, HelpCircle, ShieldCheck, Mail } from 'lucide-react';
import { authService } from '../../services/authService';
import { useAuth } from '../../hooks/useAuth';

export const AccountSettingsPanel = ({ mode = 'settings' }) => {
  const { user, reloadUser } = useAuth();

  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    city: '',
    area: '',
    businessName: '',
    serviceCategory: ''
  });
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [pwFeedback, setPwFeedback] = useState({ type: '', text: '' });
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      name: user.name || '',
      phone: user.phone || '',
      city: user.city || '',
      area: user.area || '',
      businessName: user.businessName || '',
      serviceCategory: user.serviceCategory || ''
    });
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback({ type: '', text: '' });
    try {
      const payload = {
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
        city: profileForm.city.trim(),
        area: profileForm.area.trim()
      };
      if (user?.role === 'Provider') {
        payload.businessName = profileForm.businessName.trim();
        payload.serviceCategory = profileForm.serviceCategory.trim();
      }
      const res = await authService.updateProfile(payload);
      await reloadUser();
      setProfileFeedback({
        type: 'success',
        text: res.message || 'Account profile updated.'
      });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        text: err.message || 'Unable to update profile.'
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwFeedback({ type: '', text: '' });
    if (pwForm.newPassword.length < 8) {
      setPwFeedback({
        type: 'error',
        text: 'New password must be at least 8 characters long.'
      });
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwFeedback({
        type: 'error',
        text: 'New password and confirmation do not match.'
      });
      return;
    }

    setSavingPw(true);
    try {
      const res = await authService.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwFeedback({
        type: 'success',
        text: res.message || 'Password updated cleanly.'
      });
    } catch (err) {
      setPwFeedback({
        type: 'error',
        text: err.message || 'Could not update password.'
      });
    } finally {
      setSavingPw(false);
    }
  };

  if (mode === 'help') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EAECEF] p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EBF7F0] text-[#0B6E4F] flex items-center justify-center">
              <HelpCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Sahulat Support &amp; Operations Guide</h2>
              <p className="text-xs text-slate-500">Quick answers for marketplace workflows and QR receipts</p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]">
              <div className="font-bold text-slate-900">QR Booking Receipts &amp; Live Tracking</div>
              <p className="text-slate-600 mt-1 leading-relaxed">
                Every booking automatically generates a 1:1 unique QR receipt with an unguessable tracking link. Customers and providers can share or print the pass so anyone with the QR can view live status transitions without seeing personal addresses, phone numbers, or payment records.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]">
              <div className="font-bold text-slate-900">Real-Time Status Workflow</div>
              <p className="text-slate-600 mt-1 leading-relaxed">
                Bookings flow sequentially from Requested → Accepted → On the way → In Progress → Completed. Completing a booking automatically records an idempotent simulated settlement receipt.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]">
              <div className="font-bold text-slate-900">Provider Verification &amp; Safety</div>
              <p className="text-slate-600 mt-1 leading-relaxed">
                Service partners undergo identity and credential review before receiving customer requests. Suspended or unapproved accounts remain blocked from marketplace transactions.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EAECEF] p-6 shadow-2xs space-y-4 self-start">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
            <span>Direct Escalation Desk</span>
          </h3>
          <div className="p-4 rounded-xl bg-[#EBF7F0] border border-[#CBEAD8] text-xs space-y-1.5">
            <div className="font-bold text-[#0B6E4F]">Sahulat Trust &amp; Operations</div>
            <div className="text-slate-700">Support Hours: Mon – Sat, 9:00 AM – 8:00 PM PKT</div>
            <div className="font-mono text-[11px] text-slate-800 pt-1">support@sahulat.pk</div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
            <span>Signed in as {user?.email} ({user?.role})</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Profile Details Card */}
      <form
        onSubmit={handleSaveProfile}
        className="lg:col-span-7 bg-white rounded-2xl border border-[#EAECEF] p-6 shadow-2xs space-y-4 text-xs"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#EAECEF]">
          <div className="w-9 h-9 rounded-xl bg-[#EBF7F0] text-[#0B6E4F] flex items-center justify-center">
            <User className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {user?.role === 'Provider' ? 'Business & Contact Profile' : 'Profile Information'}
            </h2>
            <p className="text-[11px] text-slate-500">
              Keep your Sahulat contact details and coverage area accurate
            </p>
          </div>
        </div>

        {profileFeedback.text && (
          <div
            role="status"
            className={`p-3 rounded-xl border font-medium ${
              profileFeedback.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-[#EBF7F0] border-[#CBEAD8] text-[#0B6E4F]'
            }`}
          >
            {profileFeedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Email (Verified)</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-slate-100 text-slate-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
            <input
              type="text"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              placeholder="+92 300 0000000"
              className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">City</label>
            <input
              type="text"
              value={profileForm.city}
              onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
              placeholder="Karachi, Lahore, Islamabad..."
              className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
            />
          </div>

          <div className={user?.role === 'Provider' ? '' : 'sm:col-span-2'}>
            <label className="block font-semibold text-slate-700 mb-1">Neighborhood / Area</label>
            <input
              type="text"
              value={profileForm.area}
              onChange={(e) => setProfileForm({ ...profileForm, area: e.target.value })}
              placeholder="Gulshan, DHA, Johar Town..."
              className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
            />
          </div>

          {user?.role === 'Provider' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Business Name</label>
                <input
                  type="text"
                  value={profileForm.businessName}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, businessName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  Primary Service Category
                </label>
                <input
                  type="text"
                  value={profileForm.serviceCategory}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, serviceCategory: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
                />
              </div>
            </>
          )}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B6E4F] hover:bg-[#08553D] disabled:opacity-60 text-white font-bold cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{savingProfile ? 'Saving...' : 'Save Profile Changes'}</span>
          </button>
        </div>
      </form>

      {/* Security / Change Password Card */}
      <form
        onSubmit={handleChangePassword}
        className="lg:col-span-5 bg-white rounded-2xl border border-[#EAECEF] p-6 shadow-2xs space-y-4 text-xs self-start"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#EAECEF]">
          <div className="w-9 h-9 rounded-xl bg-[#EBF7F0] text-[#0B6E4F] flex items-center justify-center">
            <Lock className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Security &amp; Password</h2>
            <p className="text-[11px] text-slate-500">Update your account password securely</p>
          </div>
        </div>

        {pwFeedback.text && (
          <div
            role="status"
            className={`p-3 rounded-xl border font-medium ${
              pwFeedback.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-[#EBF7F0] border-[#CBEAD8] text-[#0B6E4F]'
            }`}
          >
            {pwFeedback.text}
          </div>
        )}

        <div>
          <label className="block font-semibold text-slate-700 mb-1">Current Password</label>
          <input
            type="password"
            required
            value={pwForm.currentPassword}
            onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">New Password</label>
          <input
            type="password"
            required
            minLength={8}
            value={pwForm.newPassword}
            onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">Confirm New Password</label>
          <input
            type="password"
            required
            minLength={8}
            value={pwForm.confirmPassword}
            onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
          />
        </div>

        <button
          type="submit"
          disabled={savingPw}
          className="w-full px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold cursor-pointer"
        >
          {savingPw ? 'Updating Password...' : 'Change Password'}
        </button>
      </form>
    </div>
  );
};
