import React, { useEffect, useState } from 'react';
import { XCircle, Clock, CheckCircle2, RefreshCw, Briefcase, MapPin } from 'lucide-react';
import { useAuth, getDashboardPathForUser } from '../../context/AuthContext';
import { ProviderVerificationPanel } from '../../components/provider/ProviderVerificationPanel';
import { PartnerFrame } from '../../components/provider/PartnerFrame';
import { Panel, Btn, Pill } from '../../ui/primitives';

export const ProviderStatusPage = ({ onNavigate }) => {
  const { user, logout, reloadUser } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (user && user.role === 'Provider' && user.approvalStatus === 'Approved') {
      onNavigate(getDashboardPathForUser(user), { replace: true });
    }
  }, [user, onNavigate]);

  if (!user) return null;

  const isRejected = user.approvalStatus === 'Rejected';
  const isApproved = user.approvalStatus === 'Approved';

  const handleLogout = async () => {
    await logout();
    onNavigate('/login');
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const updated = await reloadUser();
      if (updated.approvalStatus === 'Approved') onNavigate('/provider/dashboard', { replace: true });
      else if (updated.approvalStatus === 'Pending') onNavigate('/provider/pending', { replace: true });
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <PartnerFrame
      subtitle="Application status"
      onHome={() => onNavigate('/')}
      onLogout={handleLogout}
      actions={<Btn size="sm" variant="ghost" icon={RefreshCw} loading={isRefreshing} onClick={handleRefresh}>Refresh</Btn>}
    >
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-3 pt-5">
          <div>
            <h1 className="font-display text-2xl font-semibold">{user.businessName || user.name}</h1>
            <p className="mt-1 text-sm text-muted">{user.name} · {user.email}</p>
          </div>
          <Pill status={isRejected ? 'Rejected' : isApproved ? 'Approved' : 'Pending'} />
        </div>

        {isRejected ? (
          <div id="provider-rejected-notice" className="mt-5 flex items-start gap-3.5 rounded-xl border border-[#f0c4cf] bg-rose-50 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose text-white"><XCircle size={20} /></span>
            <div>
              <h2 className="font-display text-[15px] font-semibold text-[#6e1d31]">Your application was not approved</h2>
              <p className="mt-1.5 text-[13px] text-[#8d2640]">
                <b>Reason from the reviewer:</b> {user.rejectionReason || 'We could not verify the business or ID details you sent.'}
              </p>
              <p className="mt-2 text-[13px] text-[#8d2640]">Fix the details below and resubmit. An admin will look at it again.</p>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex items-start gap-3.5 rounded-xl border border-sun/40 bg-sun-50 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sun text-deep">
              {isApproved ? <CheckCircle2 size={20} /> : <Clock size={20} />}
            </span>
            <div>
              <h2 className="font-display text-[15px] font-semibold">Status: {user.verificationStage || user.approvalStatus}</h2>
              <p className="mt-1 text-[13px] text-[#6b4d00]">Press Refresh to see the latest decision.</p>
            </div>
          </div>
        )}

        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-canvas px-4 py-3">
            <dt className="flex items-center gap-1.5 text-xs text-muted"><Briefcase size={14} /> Service</dt>
            <dd className="mt-1 text-sm font-semibold">{user.serviceCategory}</dd>
          </div>
          <div className="rounded-xl bg-canvas px-4 py-3">
            <dt className="flex items-center gap-1.5 text-xs text-muted"><MapPin size={14} /> Location</dt>
            <dd className="mt-1 text-sm font-semibold">{user.area ? `${user.area}, ` : ''}{user.city || 'Pakistan'}</dd>
          </div>
        </dl>
      </Panel>

      <ProviderVerificationPanel
        user={user}
        onSubmitted={async () => {
          const updated = await reloadUser();
          if (updated?.approvalStatus === 'Pending') onNavigate('/provider/pending', { replace: true });
        }}
      />
    </PartnerFrame>
  );
};
