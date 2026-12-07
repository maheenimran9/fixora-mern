import React, { useState, useEffect } from 'react';
import { Clock, RefreshCw, Briefcase, MapPin, FileBadge2 } from 'lucide-react';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { ProviderVerificationPanel } from '../../components/provider/ProviderVerificationPanel';
import { PartnerFrame } from '../../components/provider/PartnerFrame';
import { Panel, Btn } from '../../ui/primitives';
import { useLive } from '../../hooks/useLive';

export const ProviderPendingPage = ({ onNavigate }) => {
  const { user, logout, reloadUser } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  useEffect(() => {
    if (user && user.role === 'Provider' && user.approvalStatus !== 'Pending') {
      onNavigate(getDashboardPathForUser(user), { replace: true });
    }
  }, [user, onNavigate]);

  // Check for the admin's decision in the background (every 8s) so the page moves on by itself.
  useLive(async () => {
    if (user?.role === 'Provider' && user.approvalStatus === 'Pending') await reloadUser();
  }, { interval: 8000, enabled: Boolean(user) });

  if (!user) return null;

  const handleRefreshStatus = async () => {
    setIsRefreshing(true);
    setStatusNote('');
    try {
      const updated = await reloadUser();
      if (updated.approvalStatus === 'Approved') return onNavigate('/provider/dashboard', { replace: true });
      if (updated.approvalStatus === 'Rejected') return onNavigate('/provider/status', { replace: true });
      await authService.getProviderStatus();
      setStatusNote('Still under review. We check again every few seconds.');
    } catch {
      setStatusNote('Could not check right now. Try again in a moment.');
    } finally {
      setIsRefreshing(false);
    }
    return undefined;
  };

  const handleLogout = async () => {
    await logout();
    onNavigate('/login');
  };

  const facts = [
    { icon: Briefcase, label: 'Service', value: user.serviceCategory || 'Service provider' },
    { icon: MapPin, label: 'Coverage', value: user.area && user.city ? `${user.area}, ${user.city}` : user.city || 'Assigned' },
    { icon: FileBadge2, label: 'Document reference', value: user.documentReference || 'Submitted', mono: true }
  ];

  return (
    <PartnerFrame subtitle="Partner verification" onHome={() => onNavigate('/')} onLogout={handleLogout}>
      <Panel>
        <div className="pt-5">
          <h1 className="font-display text-2xl font-semibold">Welcome, {user.name}</h1>
          <p className="mt-1 text-sm text-muted">{user.businessName || user.name} · {user.email}</p>
        </div>

        <div id="provider-pending-notice" className="mt-5 flex items-start gap-3.5 rounded-xl border border-sun/40 bg-sun-50 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sun text-deep"><Clock size={20} /></span>
          <div>
            <h2 className="font-display text-[15px] font-semibold">An admin is reviewing your profile</h2>
            <p className="mt-1 text-[13px] text-[#6b4d00]">
              You cannot accept jobs until you are approved. Your email is already verified, so the only step left is the admin check.
            </p>
          </div>
        </div>

        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          {facts.map((f) => (
            <div key={f.label} className="rounded-xl bg-canvas px-4 py-3">
              <dt className="flex items-center gap-1.5 text-xs text-muted"><f.icon size={14} /> {f.label}</dt>
              <dd className={`mt-1 text-sm font-semibold ${f.mono ? 'font-mono' : ''}`}>{f.value}</dd>
            </div>
          ))}
        </dl>

        {statusNote && <p className="mt-4 text-[13px] text-muted">{statusNote}</p>}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4">
          <span className="text-[13px] text-muted">This page refreshes itself when the admin decides.</span>
          <Btn id="btn-refresh-provider-status" variant="primary" icon={RefreshCw} loading={isRefreshing} onClick={handleRefreshStatus}>
            Check status now
          </Btn>
        </div>
      </Panel>

      <ProviderVerificationPanel user={user} onSubmitted={async () => { await reloadUser(); }} />
    </PartnerFrame>
  );
};
