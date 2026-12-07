import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  LayoutDashboard, KanbanSquare, Wallet, CalendarClock, ShieldCheck, QrCode, Bell, Briefcase, Settings,
  MapPin, Phone, Check, X, ArrowRight, Star, CheckCheck, Clock3, Banknote
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useLive } from '../../hooks/useLive';
import { bookingService } from '../../services/bookingService';
import { authService } from '../../services/authService';
import { Shell } from '../../ui/Shell';
import {
  Panel, PageHeader, StatRibbon, Btn, Pill, Empty, Modal, Field, Input, Textarea, Tabs, DataTable,
  ToastProvider, useToast, RouteRail, Skeleton, money, fmtDate, fmtDateTime, timeAgo, cx
} from '../../ui/primitives';
import { AccountSettingsPanel } from '../../components/dashboard/AccountSettingsPanel';
import { QrReceiptModal } from '../../components/qr/QrReceiptModal';
import { ProviderVerificationPanel } from '../../components/provider/ProviderVerificationPanel';

const NEXT = {
  Accepted: { to: 'On the way', label: 'Mark on the way' },
  'On the way': { to: 'In Progress', label: 'Start job' },
  'In Progress': { to: 'Completed', label: 'Mark completed' }
};
const COLUMNS = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'];
const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STANDARD_SLOTS = ['08:00 AM - 10:00 AM', '10:00 AM - 12:00 PM', '01:00 PM - 03:00 PM', '03:00 PM - 05:00 PM', '05:00 PM - 07:00 PM'];
const EMPTY_WALLET = { transactions: [], summary: { completedCount: 0, grossAmount: 0, platformFees: 0, providerEarnings: 0 } };

const stampsFrom = (b) => {
  const out = {};
  (b.statusHistory || []).forEach((h) => { out[h.status] = fmtDateTime(h.timestamp); });
  return out;
};

function Dashboard({ onNavigate }) {
  const { user, logout, reloadUser } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('overview');
  const [query, setQuery] = useState('');
  const [jobsView, setJobsView] = useState('board');

  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [wallet, setWallet] = useState(EMPTY_WALLET);

  const [busyId, setBusyId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [declineFor, setDeclineFor] = useState(null);
  const [declineReason, setDeclineReason] = useState('');
  const [qr, setQr] = useState({ isOpen: false, bookingId: null, initialData: null });

  const [avail, setAvail] = useState({ isAvailable: true, workingHours: '09:00 AM - 07:00 PM', availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], availabilitySlots: STANDARD_SLOTS });
  const [savingAvail, setSavingAvail] = useState(false);

  const seenRequested = useRef(null);

  useEffect(() => {
    if (!user) return;
    setAvail({
      isAvailable: user.isAvailable !== false,
      workingHours: user.workingHours || '09:00 AM - 07:00 PM',
      availabilityDays: Array.isArray(user.availabilityDays) && user.availabilityDays.length ? user.availabilityDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      availabilitySlots: Array.isArray(user.availabilitySlots) && user.availabilitySlots.length ? user.availabilitySlots : STANDARD_SLOTS
    });
  }, [user]);

  const load = useCallback(async () => {
    const [assigned, alerts, w, r] = await Promise.all([
      bookingService.listMyBookings(),
      bookingService.listNotifications(),
      bookingService.getMyWallet().catch(() => EMPTY_WALLET),
      bookingService.listMyReceipts().catch(() => [])
    ]);
    setBookings(assigned);
    setNotifications(alerts);
    setWallet(w);
    setReceipts(r);
    // tell the provider when a brand-new request shows up (polling or socket)
    const ids = assigned.filter((b) => b.status === 'Requested').map((b) => b.id);
    if (seenRequested.current) {
      const fresh = ids.filter((id) => !seenRequested.current.has(id));
      if (fresh.length) toast(fresh.length === 1 ? 'New job request just came in.' : `${fresh.length} new job requests just came in.`, 'info');
    }
    seenRequested.current = new Set(ids);
  }, [toast]);

  const live = useLive(load, { interval: 6000 });

  const requested = useMemo(() => bookings.filter((b) => b.status === 'Requested'), [bookings]);
  const active = useMemo(() => bookings.filter((b) => ['Accepted', 'On the way', 'In Progress'].includes(b.status)), [bookings]);
  const completed = useMemo(() => bookings.filter((b) => b.status === 'Completed'), [bookings]);
  const unread = notifications.filter((n) => !n.isRead).length;

  const q = query.trim().toLowerCase();
  const matches = (b) => !q || `${b.trackingId} ${b.serviceTitle} ${b.customerName} ${b.address}`.toLowerCase().includes(q);

  if (!user) return null;

  const updated = (b) => {
    if (b) setBookings((prev) => prev.map((x) => (x.id === b.id ? b : x)));
    if (detail && b && detail.id === b.id) setDetail(b);
    live.reload();
    reloadUser().catch(() => {});
  };

  const run = async (b, fn, okMsg) => {
    if (busyId) return;
    setBusyId(b.id);
    try {
      const res = await fn();
      updated(res.booking);
      toast(res.message || okMsg);
      return res;
    } catch (e) {
      toast(e.message || 'That did not go through. Try again.', 'error');
      return null;
    } finally {
      setBusyId(null);
    }
  };

  const accept = (b) => run(b, () => bookingService.acceptBooking(b.id), 'Job accepted.');
  const advance = (b) => run(b, () => bookingService.updateBookingStatus(b.id, NEXT[b.status].to), 'Status updated.');
  const cancelJob = (b) => run(b, () => bookingService.cancelBooking(b.id, 'Cancelled by service provider'), 'Job cancelled.');
  const decline = async () => {
    if (declineReason.trim().length < 4) { toast('Add a short reason (4+ characters) so the customer knows why.', 'error'); return; }
    const b = declineFor;
    const res = await run(b, () => bookingService.rejectBooking(b.id, declineReason.trim()), 'Job declined.');
    if (res) { setDeclineFor(null); setDeclineReason(''); }
  };

  const saveAvailability = async (e) => {
    e.preventDefault();
    setSavingAvail(true);
    try {
      const res = await authService.updateProfile(avail);
      await reloadUser();
      toast(res.message || 'Availability saved.');
    } catch (err) {
      toast(err.message || 'Could not save availability.', 'error');
    } finally {
      setSavingAvail(false);
    }
  };

  const toggleIn = (key, value) => setAvail((a) => ({ ...a, [key]: a[key].includes(value) ? a[key].filter((x) => x !== value) : [...a[key], value] }));

  const markRead = async (id) => {
    try { await bookingService.markNotificationRead(id); setNotifications((p) => p.map((n) => (n.id === id ? { ...n, isRead: true } : n))); } catch { /* ignore */ }
  };
  const markAll = async () => {
    try { await bookingService.markAllNotificationsRead(); setNotifications((p) => p.map((n) => ({ ...n, isRead: true }))); } catch { /* ignore */ }
  };
  const openQr = (bookingId, initialData = null) => setQr({ isOpen: true, bookingId, initialData });

  /* ----------------------------- job card ----------------------------- */
  const JobCard = ({ b, compact = false }) => {
    const busy = busyId === b.id;
    const next = NEXT[b.status];
    return (
      <article className="rounded-xl border border-line bg-panel p-3.5 text-sm shadow-[0_1px_0_rgba(15,31,30,.04)]" id={`provider-booking-${b.trackingId}`}>
        <div className="flex items-start justify-between gap-2">
          <span className="font-mono text-[12px] font-semibold text-brand-700">{b.trackingId}</span>
          <Pill status={b.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid'} />
        </div>
        <h3 className="mt-1.5 font-display text-[14px] font-semibold leading-snug">{b.serviceTitle}</h3>
        <p className="mt-0.5 text-[13px] text-muted">{b.customerName}{b.customerPhone ? ` · ${b.customerPhone}` : ''}</p>
        <div className="mt-2 flex items-center gap-1.5 text-[13px] text-ink"><Clock3 size={14} className="text-faint" />{fmtDate(b.scheduledDate, { day: 'numeric', month: 'short' })}, {b.scheduledTime}</div>
        {!compact && <div className="mt-1 flex items-start gap-1.5 text-[13px] text-muted"><MapPin size={14} className="mt-0.5 shrink-0 text-faint" /><span className="line-clamp-2">{b.address}</span></div>}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line-soft pt-2.5">
          <span className="whitespace-nowrap font-display text-[15px] font-semibold">{money(b.estimatedPrice)}</span>
          <Btn size="sm" variant="quiet" onClick={() => setDetail(b)}>Details</Btn>
        </div>
        {(b.status === 'Requested' || next) && (
          <div className="mt-2 flex gap-1.5">
            {b.status === 'Requested' && (
              <>
                <Btn size="sm" variant="danger" icon={X} className="flex-1" disabled={busy} onClick={() => { setDeclineFor(b); setDeclineReason(''); }}>Decline</Btn>
                <Btn size="sm" variant="primary" icon={Check} className="flex-1" loading={busy} onClick={() => accept(b)}>Accept</Btn>
              </>
            )}
            {next && <Btn size="sm" variant={b.status === 'In Progress' ? 'accent' : 'dark'} className="flex-1" loading={busy} onClick={() => advance(b)}>{next.label}</Btn>}
          </div>
        )}
      </article>
    );
  };

  /* ----------------------------- tabs ----------------------------- */
  const overview = (
    <div className="space-y-5">
      <PageHeader
        title={`Welcome back, ${user.businessName || user.name}`}
        subtitle={`${user.serviceCategory || 'Service partner'} · ${user.area ? `${user.area}, ` : ''}${user.city || 'Pakistan'}`}
        actions={
          <button
            onClick={async () => {
              const next = { ...avail, isAvailable: !avail.isAvailable };
              setAvail(next);
              try { await authService.updateProfile(next); await reloadUser(); toast(next.isAvailable ? 'You are accepting bookings.' : 'Paused: new customers will not see you.', 'info'); } catch (e) { setAvail(avail); toast(e.message || 'Could not change availability.', 'error'); }
            }}
            className={cx('inline-flex h-9 items-center gap-2 rounded-[10px] border px-3 text-sm font-semibold', avail.isAvailable ? 'border-brand/30 bg-brand-50 text-brand-700' : 'border-line bg-panel text-muted')}
            aria-pressed={avail.isAvailable}
          >
            <span className={cx('h-2 w-2 rounded-full', avail.isAvailable ? 'bg-brand' : 'bg-faint')} />
            {avail.isAvailable ? 'Accepting bookings' : 'Paused'}
          </button>
        }
      />
      <StatRibbon items={[
        { label: 'New requests', value: requested.length, icon: Bell, tone: requested.length ? 'warn' : undefined, hint: requested.length ? 'Waiting for your answer' : 'All caught up' },
        { label: 'Jobs in progress', value: active.length, icon: Briefcase, hint: 'Accepted, travelling or working' },
        { label: 'Completed', value: completed.length, icon: CheckCheck, hint: `${bookings.length} jobs in total` },
        { label: 'Rating', value: user.totalReviews > 0 ? Number(user.averageRating).toFixed(1) : 'New', icon: Star, hint: user.totalReviews > 0 ? `${user.totalReviews} customer reviews` : 'Finish a job to get rated' },
        { label: 'Earnings', value: money(user.walletBalance ?? wallet.summary?.providerEarnings), icon: Banknote, tone: 'good', hint: '90% of each job after the 10% fee' }
      ]} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title="Needs your answer" subtitle="Accept or decline so the customer can plan." action={requested.length > 0 && <Btn size="sm" onClick={() => setTab('jobs')}>Open job board</Btn>}>
          {live.loading ? <Skeleton className="h-28" /> : requested.length === 0 ? (
            <Empty icon={Bell} title="No new requests" hint={`New bookings in ${user.area ? `${user.area}, ` : ''}${user.city || 'your area'} show up here by themselves.`} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">{requested.slice(0, 4).map((b) => <JobCard key={b.id} b={b} />)}</div>
          )}
        </Panel>
        <Panel title="Today’s pipeline" subtitle="Jobs you are working on.">
          {active.length === 0 ? <Empty icon={Briefcase} title="Nothing in progress" hint="Accepted jobs appear here with their next step." /> : (
            <ul className="space-y-3">
              {active.slice(0, 4).map((b) => (
                <li key={b.id} className="rounded-xl border border-line-soft p-3">
                  <div className="mb-2 flex items-center justify-between text-sm"><b>{b.serviceTitle}</b><span className="font-mono text-xs text-muted">{b.trackingId}</span></div>
                  <RouteRail status={b.status} />
                  <div className="mt-3 flex justify-end">{NEXT[b.status] && <Btn size="sm" variant="dark" icon={ArrowRight} loading={busyId === b.id} onClick={() => advance(b)}>{NEXT[b.status].label}</Btn>}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );

  const boardData = COLUMNS.map((c) => ({ id: c, items: bookings.filter((b) => b.status === c && matches(b)).slice(0, c === 'Completed' ? 8 : 50) }));
  const jobs = (
    <div className="space-y-5">
      <PageHeader
        title="Jobs"
        subtitle="Move each job one step at a time. Customers see every change right away."
        actions={<Tabs value={jobsView} onChange={setJobsView} options={[{ id: 'board', label: 'Board' }, { id: 'list', label: 'List' }]} />}
      />
      {jobsView === 'board' ? (
        <div className="ui-scroll -mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          <div className="grid min-w-[1080px] grid-cols-5 gap-3">
            {boardData.map((col) => (
              <section key={col.id} className="rounded-[14px] bg-line-soft/70 p-2.5" aria-label={col.id}>
                <header className="mb-2.5 flex items-center justify-between px-1.5"><Pill status={col.id} /><span className="text-xs font-semibold text-muted">{bookings.filter((b) => b.status === col.id).length}</span></header>
                <div className="space-y-2.5">
                  {col.items.length === 0 ? <p className="px-2 py-6 text-center text-xs text-faint">Empty</p> : col.items.map((b) => <JobCard key={b.id} b={b} compact />)}
                </div>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <Panel flush>
          <DataTable
            rows={bookings.filter(matches)}
            onRowClick={setDetail}
            empty={<Empty title="No jobs match" hint="Try clearing the search." />}
            columns={[
              { key: 'trackingId', label: 'Job', render: (b) => <span className="font-mono text-[12px] font-semibold text-brand-700">{b.trackingId}</span> },
              { key: 'serviceTitle', label: 'Service', render: (b) => <div><div className="font-semibold">{b.serviceTitle}</div><div className="text-xs text-muted">{b.customerName}</div></div> },
              { key: 'when', label: 'When', render: (b) => `${fmtDate(b.scheduledDate, { day: 'numeric', month: 'short' })}, ${b.scheduledTime}` },
              { key: 'status', label: 'Status', render: (b) => <Pill status={b.status} /> },
              { key: 'price', label: 'Price', align: 'right', render: (b) => money(b.estimatedPrice) }
            ]}
          />
        </Panel>
      )}
    </div>
  );

  const s = wallet.summary || {};
  const earnings = (
    <div className="space-y-5">
      <PageHeader title="Earnings" subtitle="Your payout lands here as soon as a paid job is marked completed." />
      <StatRibbon items={[
        { label: 'Available balance', value: money(user.walletBalance ?? s.providerEarnings), tone: 'good', hint: `${s.completedCount || 0} settled jobs` },
        { label: 'Job value', value: money(s.grossAmount), hint: 'What customers paid' },
        { label: 'Platform fee', value: money(s.platformFees), hint: '10% per completed job' }
      ]} />
      <Panel title="Transactions" flush>
        <DataTable
          rows={wallet.transactions || []}
          empty={<Empty icon={Wallet} title="No payouts yet" hint="Complete a paid job and the payout shows up here." />}
          columns={[
            { key: 'transactionId', label: 'Transaction', render: (t) => <span className="font-mono text-[12px]">{t.transactionId}</span> },
            { key: 'trackingId', label: 'Job', render: (t) => <span className="font-mono text-[12px] text-brand-700">{t.trackingId}</span> },
            { key: 'serviceTitle', label: 'Service' },
            { key: 'createdAt', label: 'Date', render: (t) => fmtDateTime(t.paidAt || t.createdAt) },
            { key: 'amount', label: 'Amount', align: 'right', render: (t) => <b>{money(t.amount)}</b> }
          ]}
        />
      </Panel>
    </div>
  );

  const availability = (
    <div className="space-y-5">
      <PageHeader title="Availability" subtitle="Customers can only book the days and time slots you switch on." />
      <form onSubmit={saveAvailability} className="space-y-5">
        <Panel title="Status">
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={avail.isAvailable} onChange={(e) => setAvail((a) => ({ ...a, isAvailable: e.target.checked }))} className="h-4 w-4 accent-[#12805c]" />
            <span><b>Accept new bookings</b><span className="block text-muted">Turn off while you are away. Existing jobs stay as they are.</span></span>
          </label>
        </Panel>
        <Panel title="Working days">
          <div className="flex flex-wrap gap-2">
            {ALL_DAYS.map((d) => {
              const on = avail.availabilityDays.includes(d);
              return <button key={d} type="button" aria-pressed={on} onClick={() => toggleIn('availabilityDays', d)} className={cx('h-9 min-w-[56px] rounded-[10px] border px-3 text-sm font-semibold', on ? 'border-brand bg-brand text-white' : 'border-line bg-panel text-muted hover:text-ink')}>{d}</button>;
            })}
          </div>
        </Panel>
        <Panel title="Time slots" subtitle="Pick every slot you can take.">
          <div className="flex flex-wrap gap-2">
            {STANDARD_SLOTS.map((slot) => {
              const on = avail.availabilitySlots.includes(slot);
              return <button key={slot} type="button" aria-pressed={on} onClick={() => toggleIn('availabilitySlots', slot)} className={cx('h-9 rounded-[10px] border px-3 text-sm font-semibold', on ? 'border-brand bg-brand-50 text-brand-700' : 'border-line bg-panel text-muted hover:text-ink')}>{slot}</button>;
            })}
          </div>
          <div className="mt-4 max-w-xs"><Field label="Working hours"><Input value={avail.workingHours} onChange={(e) => setAvail((a) => ({ ...a, workingHours: e.target.value }))} /></Field></div>
        </Panel>
        <div className="flex justify-end"><Btn variant="primary" size="lg" type="submit" loading={savingAvail} disabled={avail.availabilityDays.length === 0 || avail.availabilitySlots.length === 0}>Save availability</Btn></div>
      </form>
    </div>
  );

  const receiptsTab = (
    <div className="space-y-5">
      <PageHeader title="QR receipts" subtitle="Every job has a QR pass. Customers scan it to follow their booking." />
      <Panel flush>
        <DataTable
          rows={receipts}
          rowKey={(r) => r.receipt?.id}
          empty={<Empty icon={QrCode} title="No receipts yet" hint="A receipt is created with every booking." />}
          columns={[
            { key: 'n', label: 'Receipt', render: (r) => <span className="font-mono text-[12px]">{r.receipt?.receiptNumber}</span> },
            { key: 's', label: 'Service', render: (r) => <div><div className="font-semibold">{r.booking?.serviceTitle}</div><div className="text-xs text-muted">{r.booking?.customerName}</div></div> },
            { key: 'st', label: 'Status', render: (r) => <Pill status={r.booking?.status} /> },
            { key: 'a', label: '', align: 'right', render: (r) => <Btn size="sm" icon={QrCode} onClick={() => openQr(r.booking.id, r)}>Open</Btn> }
          ]}
        />
      </Panel>
    </div>
  );

  const notif = (
    <div className="space-y-5">
      <PageHeader title="Notifications" actions={unread > 0 && <Btn icon={CheckCheck} onClick={markAll}>Mark all read</Btn>} />
      <Panel flush>
        {notifications.length === 0 ? <Empty icon={Bell} title="No notifications" hint="New requests, payments and reviews land here." /> : (
          <ul className="divide-y divide-line-soft">
            {notifications.map((n) => (
              <li key={n.id} className={cx('flex items-start gap-3 px-5 py-3.5', !n.isRead && 'bg-sun-50/60')}>
                <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.isRead ? 'bg-line' : 'bg-sun')} />
                <div className="min-w-0 flex-1 text-sm"><div className="font-semibold">{n.title}</div><p className="text-[13px] text-muted">{n.message}</p><div className="mt-1 text-xs text-faint">{timeAgo(n.createdAt)}</div></div>
                {!n.isRead && <Btn size="sm" variant="quiet" onClick={() => markRead(n.id)}>Mark read</Btn>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );

  const content = {
    overview,
    jobs,
    earnings,
    availability,
    verification: <div className="space-y-5"><PageHeader title="Verification" subtitle="Customers only see verified partners." /><ProviderVerificationPanel user={user} onSubmitted={async () => { await reloadUser(); }} /></div>,
    receipts: receiptsTab,
    notifications: notif,
    profile: <div className="space-y-5"><PageHeader title="Business profile" /><AccountSettingsPanel mode="profile" /></div>,
    settings: <div className="space-y-5"><PageHeader title="Settings" /><AccountSettingsPanel mode="settings" /></div>
  }[tab];

  const nav = [
    { group: 'Work', items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'jobs', label: 'Jobs', icon: KanbanSquare, badge: requested.length || undefined },
      { id: 'earnings', label: 'Earnings', icon: Wallet },
      { id: 'availability', label: 'Availability', icon: CalendarClock }
    ] },
    { group: 'Business', items: [
      { id: 'verification', label: 'Verification', icon: ShieldCheck },
      { id: 'receipts', label: 'QR receipts', icon: QrCode },
      { id: 'notifications', label: 'Notifications', icon: Bell, badge: unread || undefined },
      { id: 'profile', label: 'Business profile', icon: Briefcase },
      { id: 'settings', label: 'Settings', icon: Settings }
    ] }
  ];

  return (
    <>
      <Shell
        brandSub="Service partner"
        nav={nav}
        active={tab}
        onSelect={setTab}
        user={user}
        userSub={`Provider · ${user.approvalStatus === 'Approved' ? 'Verified' : user.approvalStatus}`}
        onLogout={async () => { await logout(); onNavigate('/login'); }}
        onNavigate={onNavigate}
        unread={unread}
        onBell={() => setTab('notifications')}
        onRefresh={live.reload}
        refreshing={live.refreshing}
        updatedAt={live.updatedAt}
        search={tab === 'jobs' ? query : undefined}
        onSearch={tab === 'jobs' ? setQuery : undefined}
        searchPlaceholder="Search jobs"
      >
        {live.error && !live.loading && <div role="status" className="mb-4 rounded-xl border border-[#f0c4cf] bg-rose-50 px-4 py-3 text-sm text-rose">Could not refresh: {live.error}. Showing the last data we have.</div>}
        {content}
      </Shell>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.serviceTitle || ''}
        subtitle={detail?.trackingId}
        width={620}
        footer={detail && (
          <>
            <Btn icon={QrCode} onClick={() => openQr(detail.id)}>QR receipt</Btn>
            {['Accepted', 'On the way'].includes(detail.status) && <Btn variant="danger" loading={busyId === detail.id} onClick={() => cancelJob(detail)}>Cancel job</Btn>}
            {NEXT[detail.status] && <Btn variant="dark" loading={busyId === detail.id} onClick={() => advance(detail)}>{NEXT[detail.status].label}</Btn>}
            {detail.status === 'Requested' && <Btn variant="primary" loading={busyId === detail.id} onClick={() => accept(detail)}>Accept job</Btn>}
          </>
        )}
      >
        {detail && (
          <div className="space-y-5">
            <div className="flex items-center gap-2"><Pill status={detail.status} /><Pill status={detail.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid'} /></div>
            {!['Cancelled', 'Rejected'].includes(detail.status) && <RouteRail status={detail.status} stamps={stampsFrom(detail)} />}
            <dl className="grid gap-3 rounded-xl bg-canvas p-4 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted">Customer</dt><dd className="font-semibold">{detail.customerName}</dd></div>
              <div><dt className="text-xs text-muted">Phone</dt><dd className="font-semibold">{detail.customerPhone ? <a className="inline-flex items-center gap-1 text-brand-700" href={`tel:${detail.customerPhone}`}><Phone size={13} />{detail.customerPhone}</a> : '-'}</dd></div>
              <div><dt className="text-xs text-muted">Schedule</dt><dd className="font-semibold">{fmtDate(detail.scheduledDate)}, {detail.scheduledTime}</dd></div>
              <div><dt className="text-xs text-muted">Price</dt><dd className="font-semibold">{money(detail.estimatedPrice)}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-muted">Address</dt><dd className="font-semibold">{detail.address}</dd></div>
              {detail.description && <div className="sm:col-span-2"><dt className="text-xs text-muted">Customer note</dt><dd>{detail.description}</dd></div>}
            </dl>
            <div>
              <h3 className="mb-2 font-display text-sm font-semibold">Status history</h3>
              <ol className="divide-y divide-line-soft rounded-xl border border-line-soft">
                {(detail.statusHistory || []).map((h, i) => (
                  <li key={i} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
                    <span><b>{h.status}</b> <span className="text-muted">by {h.changedByRole}</span>{h.note && <span className="block text-[13px] text-muted">{h.note}</span>}</span>
                    <span className="shrink-0 text-xs text-faint">{fmtDateTime(h.timestamp)}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(declineFor)}
        onClose={() => setDeclineFor(null)}
        title="Decline this job?"
        subtitle={declineFor?.trackingId}
        width={460}
        footer={<><Btn onClick={() => setDeclineFor(null)}>Keep job</Btn><Btn variant="danger" loading={busyId === declineFor?.id} onClick={decline}>Decline job</Btn></>}
      >
        <p className="mb-3 text-sm text-muted">{declineFor?.paymentStatus === 'Paid' ? 'The customer has already paid. They will be refunded in full.' : 'The customer will be told right away.'}</p>
        <Field label="Reason"><Textarea value={declineReason} onChange={(e) => setDeclineReason(e.target.value)} placeholder="For example: fully booked that day" /></Field>
      </Modal>

      <QrReceiptModal isOpen={qr.isOpen} bookingId={qr.bookingId} initialData={qr.initialData} onClose={() => setQr({ isOpen: false, bookingId: null, initialData: null })} onNavigate={onNavigate} />
    </>
  );
}

export const ProviderDashboard = (props) => (
  <ToastProvider>
    <Dashboard {...props} />
  </ToastProvider>
);
