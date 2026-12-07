import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  Search,
  CalendarCheck2,
  MapPin,
  QrCode,
  Wallet,
  Receipt,
  Bell,
  User,
  Settings,
  Plus,
  CheckCheck,
  WifiOff,
  Star,
  ShieldCheck,
  ArrowUpRight,
  CreditCard,
  CalendarDays,
  Clock,
  Home as HomeIcon,
  Printer,
  Download,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useLive } from '../../hooks/useLive';
import { bookingService } from '../../services/bookingService';
import { createIdempotencyKey, resolveApiUrl } from '../../services/api';
import { AccountSettingsPanel } from '../../components/dashboard/AccountSettingsPanel';
import { QrReceiptModal } from '../../components/qr/QrReceiptModal';
import { ReviewModal } from '../../components/booking/ReviewModal';
import { Shell } from '../../ui/Shell';
import {
  Panel,
  PageHeader,
  StatRibbon,
  Pill,
  Btn,
  Field,
  Input,
  Textarea,
  Tabs,
  DataTable,
  Empty,
  Skeleton,
  Modal,
  RouteRail,
  Avatar,
  ToastProvider,
  useToast,
  money,
  fmtDate,
  fmtDateTime,
  timeAgo,
  cx
} from '../../ui/primitives';

const PENDING_PAY_KEY_PREFIX = 'sahulat_pending_pay_';
const PENDING_TOPUP_KEY = 'sahulat_pending_topup_key';
const ACTIVE = ['Requested', 'Accepted', 'On the way', 'In Progress'];
const STATUS_FILTERS = ['All', 'Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];

const ls = {
  get: (k) => { try { return window.localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { window.localStorage.setItem(k, v); } catch { /* ignore */ } },
  del: (k) => { try { window.localStorage.removeItem(k); } catch { /* ignore */ } }
};

function getOrCreatePendingPayKey(bookingId) {
  const k = `${PENDING_PAY_KEY_PREFIX}${bookingId}`;
  const existing = ls.get(k);
  if (existing) return existing;
  const fresh = createIdempotencyKey(`pay-${bookingId}`);
  ls.set(k, fresh);
  return fresh;
}

const TXN_TONE = { DEBIT: 'neutral', CREDIT: 'accepted', REFUND: 'requested', EARNING: 'done' };
const TXN_LABEL = { DEBIT: 'Payment', CREDIT: 'Top-up', REFUND: 'Refund', EARNING: 'Earning' };

/* Status history -> { Requested: '8 Dec, 10:02', ... } for the rail */
function stampsFrom(booking) {
  const out = {};
  (booking?.statusHistory || []).forEach((h) => {
    if (h.status && !out[h.status]) out[h.status] = fmtDateTime(h.timestamp);
  });
  return out;
}

function nextHint(b) {
  switch (b.status) {
    case 'Requested': return 'Waiting for your provider to accept.';
    case 'Accepted': return 'Accepted. The provider will head over at your slot.';
    case 'On the way': return 'Your provider is on the way.';
    case 'In Progress': return 'Work is under way.';
    case 'Completed': return 'Job finished.';
    default: return '';
  }
}

/* ======================================================================= */

function Dashboard({ onNavigate, onOpenBooking, refreshTrigger = 0 }) {
  const { user, logout, reloadUser } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('overview');
  const [query, setQuery] = useState('');

  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [catalog, setCatalog] = useState({ services: [], categories: [] });
  const [providers, setProviders] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [wallet, setWallet] = useState({ walletBalance: 0, transactions: [], summary: {} });
  const [myReviews, setMyReviews] = useState([]);

  const [offline, setOffline] = useState(typeof navigator !== 'undefined' ? navigator.onLine === false : false);
  const [statusFilter, setStatusFilter] = useState('All');
  const [browseCat, setBrowseCat] = useState('All');
  const [trackQuery, setTrackQuery] = useState('');
  const [topUp, setTopUp] = useState('2500');
  const [toppingUp, setToppingUp] = useState(false);
  const [payingId, setPayingId] = useState(null);
  const [retryIds, setRetryIds] = useState([]);

  const [detail, setDetail] = useState(null);
  const [provider, setProvider] = useState(null);
  const [txnReceipt, setTxnReceipt] = useState(null);
  const [cancelFor, setCancelFor] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [qr, setQr] = useState({ isOpen: false, bookingId: null, initialData: null });
  const [reviewBooking, setReviewBooking] = useState(null);

  const seenUnread = useRef(null);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const syncRetry = useCallback((list) => {
    const ids = [];
    (list || []).forEach((b) => {
      const k = `${PENDING_PAY_KEY_PREFIX}${b.id}`;
      if (!ls.get(k)) return;
      if (b.paymentStatus === 'Paid' || b.status === 'Cancelled' || b.status === 'Rejected') ls.del(k);
      else ids.push(b.id);
    });
    setRetryIds(ids);
  }, []);

  const load = useCallback(async () => {
    const empty = { walletBalance: 0, transactions: [], summary: {} };
    const [b, n, c, w, r, p, rv] = await Promise.all([
      bookingService.listMyBookings(),
      bookingService.listNotifications(),
      bookingService.listCatalogData().catch(() => ({ services: [], categories: [] })),
      bookingService.getMyWallet().catch(() => empty),
      bookingService.listMyReceipts().catch(() => []),
      bookingService.listVerifiedProviders().catch(() => []),
      bookingService.listMyReviews().catch(() => [])
    ]);
    setBookings(b);
    syncRetry(b);
    setNotifications(n);
    setCatalog(c);
    setWallet(w);
    setReceipts(r);
    setProviders(p);
    setMyReviews(rv);
    setDetail((d) => (d ? b.find((x) => x.id === d.id) || d : d));
    const unread = n.filter((x) => !x.isRead);
    if (seenUnread.current !== null) {
      const fresh = unread.filter((x) => !seenUnread.current.has(x.id));
      if (fresh[0]) toast(fresh[0].title || 'New update on your booking', 'info');
    }
    seenUnread.current = new Set(unread.map((x) => x.id));
  }, [syncRetry, toast]);

  const live = useLive(load, { interval: 6000, deps: [refreshTrigger], enabled: Boolean(user) });

  const bookingUpdated = useCallback((updated) => {
    setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setDetail((d) => (d?.id === updated.id ? updated : d));
    bookingService.listMyReceipts().then(setReceipts).catch(() => {});
    bookingService.getMyWallet().then(setWallet).catch(() => {});
    reloadUser().catch(() => {});
  }, [reloadUser]);

  const activeBookings = useMemo(() => bookings.filter((b) => ACTIVE.includes(b.status)), [bookings]);
  const completed = useMemo(() => bookings.filter((b) => b.status === 'Completed'), [bookings]);
  const reviewed = useMemo(() => new Map(myReviews.map((r) => [r.bookingId, r])), [myReviews]);
  const unread = notifications.filter((n) => !n.isRead).length;
  const focus = activeBookings[0] || null;

  const filteredBookings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (!q) return true;
      return `${b.trackingId} ${b.serviceTitle} ${b.serviceCategory} ${b.providerBusinessName || b.providerName} ${b.city}`.toLowerCase().includes(q);
    });
  }, [bookings, statusFilter, query]);

  const filteredServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (catalog.services || []).filter((s) => {
      if (browseCat !== 'All' && s.category !== browseCat) return false;
      return !q || `${s.title} ${s.category} ${s.description}`.toLowerCase().includes(q);
    });
  }, [catalog.services, browseCat, query]);

  const tracked = useMemo(() => {
    const q = trackQuery.trim().toLowerCase();
    if (!q) return focus || bookings[0] || null;
    return bookings.find((b) => b.trackingId.toLowerCase().includes(q) || b.serviceTitle.toLowerCase().includes(q)) || null;
  }, [trackQuery, focus, bookings]);

  if (!user) return null;

  const openBooking = (id) => (onOpenBooking ? onOpenBooking(id) : setTab('browse'));
  const openQr = (bookingId, initialData = null) => setQr({ isOpen: true, bookingId, initialData });

  const doCancel = async () => {
    if (!cancelFor) return;
    setCancelling(true);
    try {
      const res = await bookingService.cancelBooking(cancelFor.id, cancelReason.trim() || 'Cancelled by customer');
      bookingUpdated(res.booking);
      toast(res.message || 'Booking cancelled.');
      setCancelFor(null);
      setCancelReason('');
    } catch (e) {
      toast(e.message || 'Could not cancel this booking.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const payingRef = useRef(false);
  const doPay = async (b) => {
    // ref guard: a fast double-click can fire twice before state updates
    if (!b?.id || payingId || payingRef.current) return;
    payingRef.current = true;
    if (offline) {
      getOrCreatePendingPayKey(b.id);
      setRetryIds((p) => (p.includes(b.id) ? p : [...p, b.id]));
      toast(`You are offline. ${b.trackingId} was not charged. Retry when you are back online; the same key is kept so you are never charged twice.`, 'error');
      return;
    }
    const key = getOrCreatePendingPayKey(b.id);
    setPayingId(b.id);
    try {
      const res = await bookingService.payBooking(b.id, key);
      ls.del(`${PENDING_PAY_KEY_PREFIX}${b.id}`);
      setRetryIds((p) => p.filter((id) => id !== b.id));
      if (res.booking) bookingUpdated(res.booking);
      else await load();
      if (res.walletBalance !== undefined) setWallet((w) => ({ ...w, walletBalance: res.walletBalance }));
      toast(res.message || `Paid ${money(b.estimatedPrice)} from your wallet.`);
      openQr(b.id); // like an ATM: show the receipt with its QR right after the one-time charge
    } catch (e) {
      if (e.isNetworkError || e.status === 0) {
        setRetryIds((p) => (p.includes(b.id) ? p : [...p, b.id]));
        toast(`Connection dropped while paying ${b.trackingId}. Tap Retry payment. You will not be charged twice.`, 'error');
      } else {
        ls.del(`${PENDING_PAY_KEY_PREFIX}${b.id}`);
        setRetryIds((p) => p.filter((id) => id !== b.id));
        toast(e.message || 'Wallet payment did not go through.', 'error');
      }
    } finally {
      payingRef.current = false;
      setPayingId(null);
    }
  };

  const doTopUp = async (e) => {
    e?.preventDefault();
    if (toppingUp) return;
    if (offline) { toast('You are offline. Reconnect to add money.', 'error'); return; }
    setToppingUp(true);
    const key = ls.get(PENDING_TOPUP_KEY) || createIdempotencyKey('topup');
    ls.set(PENDING_TOPUP_KEY, key);
    try {
      const res = await bookingService.topUpWallet(Number(topUp), key);
      ls.del(PENDING_TOPUP_KEY);
      const w = await bookingService.getMyWallet().catch(() => null);
      setWallet(w || ((p) => ({ ...p, walletBalance: res.walletBalance })));
      await reloadUser();
      toast(res.message || `Added ${money(topUp)} to your wallet.`);
    } catch (err) {
      if (!err.isNetworkError) ls.del(PENDING_TOPUP_KEY);
      toast(err.message || 'Could not add money to your wallet.', 'error');
    } finally {
      setToppingUp(false);
    }
  };

  const markRead = async (id) => {
    try {
      await bookingService.markNotificationRead(id);
      setNotifications((p) => p.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch { /* transient */ }
  };
  const markAll = async () => {
    try {
      await bookingService.markAllNotificationsRead();
      setNotifications((p) => p.map((n) => ({ ...n, isRead: true })));
    } catch { /* transient */ }
  };
  const openProvider = async (id) => {
    try { setProvider(await bookingService.getPublicProviderProfile(id)); }
    catch (e) { toast(e.message || 'Could not load this provider.', 'error'); }
  };

  const nav = [
    { group: 'Bookings', items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'browse', label: 'Browse services', icon: Search },
      { id: 'bookings', label: 'My bookings', icon: CalendarCheck2, badge: activeBookings.length || null },
      { id: 'track', label: 'Track a booking', icon: MapPin }
    ] },
    { group: 'Money', items: [
      { id: 'wallet', label: 'Wallet', icon: Wallet },
      { id: 'transactions', label: 'Transactions', icon: Receipt },
      { id: 'receipts', label: 'QR receipts', icon: QrCode }
    ] },
    { group: 'Account', items: [
      { id: 'notifications', label: 'Notifications', icon: Bell, badge: unread || null },
      { id: 'profile', label: 'Profile', icon: User },
      { id: 'settings', label: 'Settings', icon: Settings }
    ] }
  ];

  const payButton = (b, size = 'sm') => {
    if (b.paymentStatus === 'Paid' || ['Cancelled', 'Rejected'].includes(b.status)) return null;
    const retry = retryIds.includes(b.id);
    return (
      <Btn variant="primary" size={size} icon={CreditCard} loading={payingId === b.id} onClick={() => doPay(b)}>
        {retry ? 'Retry payment' : `Pay ${money(b.estimatedPrice)}`}
      </Btn>
    );
  };

  const BookingActions = ({ b }) => (
    <div className="flex flex-wrap items-center gap-2">
      {payButton(b)}
      {b.status === 'Completed' && !reviewed.has(b.id) && (
        <Btn size="sm" icon={Star} onClick={() => setReviewBooking(b)}>Rate</Btn>
      )}
      <Btn size="sm" onClick={() => setDetail(b)}>Details</Btn>
      <Btn size="sm" variant="quiet" icon={QrCode} onClick={() => openQr(b.id)} aria-label={`QR receipt for ${b.trackingId}`} />
      {['Requested', 'Accepted'].includes(b.status) && (
        <Btn size="sm" variant="danger" onClick={() => { setCancelFor(b); setCancelReason(''); }}>Cancel</Btn>
      )}
    </div>
  );

  /* ------------------------------ tabs ------------------------------ */

  const overview = (
    <div className="space-y-5">
      <PageHeader
        title={`Salaam, ${String(user.name || '').split(' ')[0]}`}
        subtitle="Your bookings, wallet and receipts in one place."
        actions={<Btn variant="accent" icon={Plus} onClick={() => openBooking()} id="btn-customer-new-booking">New booking</Btn>}
      />

      <section className="overflow-hidden rounded-[14px] border border-line bg-panel">
        {live.loading ? (
          <div className="space-y-3 p-6"><Skeleton className="h-6 w-1/3" /><Skeleton className="h-16 w-full" /></div>
        ) : focus ? (
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[13px] font-semibold text-brand-700">{focus.trackingId}</span>
                  <Pill status={focus.status} />
                  {focus.paymentStatus === 'Paid' && <Pill status="Paid" />}
                </div>
                <h2 className="mt-1.5 font-display text-xl font-semibold">{focus.serviceTitle}</h2>
                <p className="mt-1 text-sm text-muted">
                  {focus.providerBusinessName || focus.providerName} · {fmtDate(focus.scheduledDate)}, {focus.scheduledTime}
                </p>
              </div>
              <div className="text-right">
                <div className="font-display text-xl font-semibold">{money(focus.estimatedPrice)}</div>
                <div className="text-xs text-muted">{focus.paymentStatus === 'Paid' ? 'Paid from wallet' : 'Not paid yet'}</div>
              </div>
            </div>
            <div className="mt-6"><RouteRail status={focus.status} stamps={stampsFrom(focus)} /></div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4">
              <p className="text-sm text-muted">{nextHint(focus)}</p>
              <BookingActions b={focus} />
            </div>
          </div>
        ) : (
          <Empty
            icon={HomeIcon}
            title="No booking in progress"
            hint="Book a verified plumber, cleaner, electrician or tutor. You can follow every step here."
            action={<Btn variant="primary" icon={Plus} onClick={() => openBooking()}>Book a service</Btn>}
          />
        )}
      </section>

      <StatRibbon
        items={[
          { label: 'Wallet balance', value: money(wallet.walletBalance), icon: Wallet, tone: 'good', hint: 'Available to pay' },
          { label: 'Active bookings', value: activeBookings.length, icon: CalendarCheck2, hint: `${bookings.length} placed in total` },
          { label: 'Completed', value: completed.length, icon: ShieldCheck, hint: 'Finished jobs' },
          { label: 'Awaiting provider', value: bookings.filter((b) => b.status === 'Requested').length, icon: Clock, tone: 'warn', hint: 'Not accepted yet' }
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title="Recent bookings" action={<Btn size="sm" variant="quiet" onClick={() => setTab('bookings')}>View all</Btn>} flush>
          <DataTable
            dense
            rows={bookings.slice(0, 5)}
            onRowClick={setDetail}
            empty={<Empty title="No bookings yet" hint="Your first booking will show up here." />}
            columns={[
              { key: 'svc', label: 'Service', render: (b) => (<div><div className="font-semibold">{b.serviceTitle}</div><div className="font-mono text-xs text-muted">{b.trackingId}</div></div>) },
              { key: 'when', label: 'When', render: (b) => <span className="text-muted">{fmtDate(b.scheduledDate, { day: 'numeric', month: 'short' })}</span> },
              { key: 'st', label: 'Status', render: (b) => <Pill status={b.status} /> },
              { key: 'amt', label: 'Amount', align: 'right', render: (b) => <span className="font-semibold">{money(b.estimatedPrice)}</span> }
            ]}
          />
        </Panel>

        <div className="space-y-5">
          <Panel title="Add money" subtitle="Simulated wallet top-up">
            <form onSubmit={doTopUp} className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {[1000, 2500, 5000].map((v) => (
                  <button type="button" key={v} onClick={() => setTopUp(String(v))} className={cx('rounded-full border px-3 py-1 text-[13px] font-semibold', Number(topUp) === v ? 'border-brand bg-brand-50 text-brand-700' : 'border-line text-muted hover:bg-canvas')}>
                    {money(v)}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input type="number" min="100" step="100" value={topUp} onChange={(e) => setTopUp(e.target.value)} aria-label="Top-up amount in rupees" />
                <Btn variant="dark" type="submit" loading={toppingUp}>Add</Btn>
              </div>
            </form>
          </Panel>
          <Panel title="Updates" action={unread > 0 ? <Btn size="sm" variant="quiet" icon={CheckCheck} onClick={markAll}>Mark all read</Btn> : null} flush>
            {notifications.length === 0 ? <Empty title="No updates yet" hint="Status changes on your bookings appear here." /> : (
              <ul className="divide-y divide-line-soft">
                {notifications.slice(0, 4).map((n) => (
                  <li key={n.id}>
                    <button onClick={() => !n.isRead && markRead(n.id)} className="flex w-full gap-3 px-5 py-3 text-left hover:bg-canvas/60">
                      <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.isRead ? 'bg-line' : 'bg-sun')} />
                      <span className="min-w-0"><span className="block truncate text-sm font-semibold">{n.title}</span><span className="block text-xs text-muted">{timeAgo(n.createdAt)}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );

  const browse = (
    <div className="space-y-5">
      <PageHeader title="Browse services" subtitle="Pick a service, then choose a verified provider and a time slot." />
      <Tabs value={browseCat} onChange={setBrowseCat} options={['All', ...(catalog.categories || []).map((c) => c.name || c.title || c)]} />
      {filteredServices.length === 0 ? <Panel><Empty title="No services match" hint="Try another category or clear the search." /></Panel> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredServices.map((s) => (
            <article key={s.id} className="flex flex-col overflow-hidden rounded-[14px] border border-line bg-panel">
              {s.imageUrl && <img src={resolveApiUrl(s.imageUrl)} alt="" className="h-36 w-full object-cover" loading="lazy" />}
              <div className="flex flex-1 flex-col p-4">
                <div className="text-xs font-semibold text-brand-700">{s.category}</div>
                <h3 className="mt-0.5 font-display text-[15px] font-semibold">{s.title}</h3>
                <p className="mt-1 line-clamp-2 flex-1 text-[13px] text-muted">{s.description}</p>
                <div className="mt-3 flex items-center justify-between">
                  <div><span className="font-display font-semibold">{money(s.price)}</span><span className="ml-2 text-xs text-muted">{s.duration}</span></div>
                  <Btn size="sm" variant="primary" onClick={() => openBooking(s.id)}>Book</Btn>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <Panel title="Verified providers" subtitle="Every partner below passed Sahulat ID checks.">
        {providers.length === 0 ? <Empty title="No verified providers yet" /> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {providers.map((p) => (
              <button key={p.id} onClick={() => openProvider(p.id)} className="flex items-center gap-3 rounded-xl border border-line-soft p-3 text-left hover:bg-canvas/70">
                <Avatar name={p.businessName || p.name} src={p.avatarUrl} size={42} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.businessName || p.name}</span>
                  <span className="block truncate text-xs text-muted">{p.serviceCategory}{p.area ? ` · ${p.area}` : ''}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[13px] font-semibold"><Star size={14} className="fill-sun text-sun" />{p.totalReviews > 0 ? Number(p.averageRating).toFixed(1) : 'New'}</span>
              </button>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );

  const bookingsTab = (
    <div className="space-y-5">
      <PageHeader title="My bookings" subtitle="Everything you have booked, newest first." actions={<Btn variant="accent" icon={Plus} onClick={() => openBooking()}>New booking</Btn>} />
      <Tabs
        value={statusFilter}
        onChange={setStatusFilter}
        options={STATUS_FILTERS.map((s) => ({ id: s, label: s, count: s === 'All' ? bookings.length : bookings.filter((b) => b.status === s).length }))}
      />
      {filteredBookings.length === 0 ? (
        <Panel><Empty title="No bookings in this view" hint="Change the filter or make a new booking." /></Panel>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((b) => (
            <article key={b.id} className="rounded-[14px] border border-line bg-panel p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[13px] font-semibold text-brand-700">{b.trackingId}</span>
                    <Pill status={b.status} />
                    <Pill status={b.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid'} />
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold">{b.serviceTitle}</h3>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
                    <span>{b.providerBusinessName || b.providerName}</span>
                    <span className="inline-flex items-center gap-1"><CalendarDays size={14} />{fmtDate(b.scheduledDate)}, {b.scheduledTime}</span>
                    <span className="inline-flex items-center gap-1"><MapPin size={14} />{b.address}</span>
                  </p>
                </div>
                <div className="font-display text-lg font-semibold">{money(b.estimatedPrice)}</div>
              </div>
              {b.status !== 'Cancelled' && b.status !== 'Rejected' && <div className="mt-4"><RouteRail status={b.status} stamps={stampsFrom(b)} /></div>}
              <div className="mt-4 border-t border-line-soft pt-3"><BookingActions b={b} /></div>
            </article>
          ))}
        </div>
      )}
    </div>
  );

  const trackTab = (
    <div className="space-y-5">
      <PageHeader title="Track a booking" subtitle="Look up a booking by tracking number or service." />
      <div className="max-w-md"><Input value={trackQuery} onChange={(e) => setTrackQuery(e.target.value)} placeholder="SH-2026-0001" aria-label="Tracking number" /></div>
      {!tracked ? (
        <Panel><Empty icon={MapPin} title="No matching booking" hint="Check the tracking number printed on your receipt." /></Panel>
      ) : (
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2"><span className="font-mono text-[13px] font-semibold text-brand-700">{tracked.trackingId}</span><Pill status={tracked.status} /></div>
              <h2 className="mt-1 font-display text-lg font-semibold">{tracked.serviceTitle}</h2>
              <p className="text-sm text-muted">{tracked.providerBusinessName || tracked.providerName} · {fmtDate(tracked.scheduledDate)}, {tracked.scheduledTime}</p>
            </div>
            <Btn icon={QrCode} onClick={() => openQr(tracked.id)}>QR receipt</Btn>
          </div>
          <div className="my-6"><RouteRail status={tracked.status} stamps={stampsFrom(tracked)} /></div>
          <h3 className="mb-2 font-display text-sm font-semibold">History</h3>
          <ol className="divide-y divide-line-soft rounded-xl border border-line-soft">
            {(tracked.statusHistory || []).map((h, i) => (
              <li key={i} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
                <span><b>{h.status}</b> <span className="text-muted">by {h.changedByRole}</span>{h.note && <span className="block text-[13px] text-muted">{h.note}</span>}</span>
                <span className="shrink-0 text-xs text-faint">{fmtDateTime(h.timestamp)}</span>
              </li>
            ))}
          </ol>
        </Panel>
      )}
    </div>
  );

  const receiptsTab = (
    <div className="space-y-5">
      <PageHeader title="QR receipts" subtitle="Each booking has a QR pass. Anyone who scans it sees limited, privacy-safe tracking." />
      {receipts.length === 0 ? <Panel><Empty icon={QrCode} title="No receipts yet" hint="A receipt is created as soon as you book." /></Panel> : (
        <div className="grid gap-4 md:grid-cols-2">
          {receipts.map((item) => {
            const { booking, receipt, qrDataUrl } = item;
            const revoked = receipt.status === 'Revoked';
            return (
              <article key={receipt.id} className="flex gap-4 rounded-[14px] border border-line bg-panel p-4">
                <div className="grid h-[104px] w-[104px] shrink-0 place-items-center rounded-xl border border-line-soft bg-white p-2">
                  {qrDataUrl && <img src={qrDataUrl} alt={`QR code for ${booking.trackingId}`} className={cx('h-full w-full', revoked && 'opacity-25 grayscale')} />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[13px] font-semibold text-brand-700">{booking.trackingId}</div>
                  <div className="truncate text-sm font-semibold">{booking.serviceTitle}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted"><Pill status={booking.status} />{revoked && <span className="text-rose">Revoked</span>}</div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Btn size="sm" onClick={() => openQr(booking.id, item)}>Open</Btn>
                    {!revoked && <Btn size="sm" variant="quiet" icon={ExternalLink} onClick={() => onNavigate(`/track/${receipt.publicToken}`)}>Public page</Btn>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );

  const walletTab = (
    <div className="space-y-5">
      <PageHeader title="Wallet" subtitle="A simulated Sahulat Wallet. Payments are protected against double charges." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="rounded-[14px] bg-deep p-6 text-white">
          <div className="text-sm text-[#9cc2bb]">Available balance</div>
          <div className="mt-2 font-display text-4xl font-semibold">{money(wallet.walletBalance)}</div>
          <p className="mt-4 max-w-[40ch] text-[13px] text-[#9cc2bb]">Cancelling a paid booking refunds the full amount here automatically.</p>
        </section>
        <Panel title="Add money">
          <form onSubmit={doTopUp} className="space-y-3">
            <Field label="Amount (Rs.)"><Input type="number" min="100" step="100" value={topUp} onChange={(e) => setTopUp(e.target.value)} /></Field>
            <div className="flex flex-wrap gap-2">
              {[1000, 2500, 5000, 10000].map((v) => <button key={v} type="button" onClick={() => setTopUp(String(v))} className="rounded-full border border-line px-3 py-1 text-[13px] font-semibold text-muted hover:bg-canvas">{money(v)}</button>)}
            </div>
            <Btn variant="primary" type="submit" loading={toppingUp}>Add to wallet</Btn>
          </form>
        </Panel>
      </div>
      <StatRibbon items={[
        { label: 'Transactions', value: (wallet.transactions || []).length },
        { label: 'Total paid', value: money(wallet.summary?.grossAmount), tone: 'good' },
        { label: 'Refunded', value: money(wallet.summary?.refundedAmount) }
      ]} />
      {bookings.some((b) => b.paymentStatus !== 'Paid' && ACTIVE.includes(b.status)) && (
        <Panel title="Waiting for payment" flush>
          <ul className="divide-y divide-line-soft">
            {bookings.filter((b) => b.paymentStatus !== 'Paid' && ACTIVE.includes(b.status)).map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div><div className="text-sm font-semibold">{b.serviceTitle}</div><div className="font-mono text-xs text-muted">{b.trackingId}</div></div>
                {payButton(b)}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );

  const txTab = (
    <div className="space-y-5">
      <PageHeader title="Transactions" subtitle="Payments, top-ups and refunds on your wallet." />
      <Panel flush>
        <DataTable
          rows={wallet.transactions || []}
          rowKey={(t) => t.id || t.transactionId}
          empty={<Empty icon={Receipt} title="No transactions yet" hint="Pay for a booking or add money to see entries." />}
          columns={[
            { key: 'id', label: 'Transaction', render: (t) => (<div><div className="font-mono text-[13px] font-semibold">{t.transactionId}</div><div className="text-xs text-muted">{t.serviceTitle}</div></div>) },
            { key: 'type', label: 'Type', render: (t) => <Pill status={t.transactionType}>{TXN_LABEL[t.transactionType] || t.transactionType}</Pill> },
            { key: 'ref', label: 'Reference', render: (t) => <span className="font-mono text-[13px] text-muted">{t.trackingId || '-'}</span> },
            { key: 'amt', label: 'Amount', align: 'right', render: (t) => <span className="font-semibold">{money(t.amount)}</span> },
            { key: 'date', label: 'Date', render: (t) => <span className="text-muted">{fmtDateTime(t.paidAt || t.createdAt)}</span> },
            { key: 'rc', label: '', align: 'right', render: (t) => <Btn size="sm" variant="quiet" onClick={() => setTxnReceipt(t)}>Receipt</Btn> }
          ]}
        />
      </Panel>
    </div>
  );

  const notifTab = (
    <div className="space-y-5">
      <PageHeader title="Notifications" actions={unread > 0 && <Btn icon={CheckCheck} onClick={markAll}>Mark all read</Btn>} />
      <Panel flush>
        {notifications.length === 0 ? <Empty icon={Bell} title="No notifications yet" hint="You will see booking updates here as they happen." /> : (
          <ul className="divide-y divide-line-soft">
            {notifications.map((n) => (
              <li key={n.id}>
                <button onClick={() => !n.isRead && markRead(n.id)} className={cx('flex w-full gap-3 px-5 py-3.5 text-left', !n.isRead && 'bg-sun-50/60')}>
                  <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.isRead ? 'bg-line' : 'bg-sun')} />
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{n.title}</span><span className="block text-[13px] text-muted">{n.message}</span></span>
                  <span className="shrink-0 text-xs text-faint">{timeAgo(n.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );

  const content = {
    overview,
    browse,
    bookings: bookingsTab,
    track: trackTab,
    receipts: receiptsTab,
    wallet: walletTab,
    transactions: txTab,
    notifications: notifTab,
    profile: <div className="space-y-5"><PageHeader title="Profile" /><AccountSettingsPanel mode="profile" /></div>,
    settings: <div className="space-y-5"><PageHeader title="Settings" /><AccountSettingsPanel mode="settings" /></div>
  }[tab];

  return (
    <>
      <Shell
        brandSub="Customer"
        nav={nav}
        active={tab}
        onSelect={setTab}
        user={user}
        userSub="Customer"
        onLogout={async () => { await logout(); onNavigate('/login'); }}
        onNavigate={onNavigate}
        unread={unread}
        onBell={() => setTab('notifications')}
        onRefresh={live.reload}
        refreshing={live.refreshing}
        updatedAt={live.updatedAt}
        search={tab === 'bookings' || tab === 'browse' ? query : undefined}
        onSearch={tab === 'bookings' || tab === 'browse' ? setQuery : undefined}
        searchPlaceholder={tab === 'browse' ? 'Search services' : 'Search bookings'}
      >
        {offline && (
          <div role="alert" className="mb-4 flex items-center gap-2.5 rounded-xl border border-[#f1d58f] bg-sun-50 px-4 py-3 text-sm text-[#6b4b00]">
            <WifiOff size={16} /> You are offline. Drafts and payment retry keys stay saved until you reconnect.
          </div>
        )}
        {live.error && !live.loading && (
          <div role="status" className="mb-4 rounded-xl border border-[#f0c4cf] bg-rose-50 px-4 py-3 text-sm text-rose">Could not refresh: {live.error}. Showing the last data we have.</div>
        )}
        {content}
      </Shell>

      {/* Booking details */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.serviceTitle}` : ''}
        subtitle={detail?.trackingId}
        width={620}
        footer={detail && (<><Btn icon={QrCode} onClick={() => openQr(detail.id)}>QR receipt</Btn>{payButton(detail, 'md')}<Btn variant="dark" onClick={() => setDetail(null)}>Close</Btn></>)}
      >
        {detail && (
          <div className="space-y-5">
            <div className="flex items-center gap-2"><Pill status={detail.status} /><Pill status={detail.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid'} /></div>
            {!['Cancelled', 'Rejected'].includes(detail.status) && <RouteRail status={detail.status} stamps={stampsFrom(detail)} />}
            <dl className="grid gap-3 rounded-xl bg-canvas p-4 text-sm sm:grid-cols-2">
              {[
                ['Provider', detail.providerBusinessName || detail.providerName],
                ['Schedule', `${fmtDate(detail.scheduledDate)}, ${detail.scheduledTime}`],
                ['Estimate', money(detail.estimatedPrice)],
                ['Category', detail.serviceCategory],
                ['Address', detail.address]
              ].map(([k, v]) => (<div key={k} className={k === 'Address' ? 'sm:col-span-2' : ''}><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>))}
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

      {/* Cancel */}
      <Modal
        open={Boolean(cancelFor)}
        onClose={() => setCancelFor(null)}
        title="Cancel this booking?"
        subtitle={cancelFor?.trackingId}
        width={460}
        footer={<><Btn onClick={() => setCancelFor(null)}>Keep booking</Btn><Btn variant="danger" loading={cancelling} onClick={doCancel}>Cancel booking</Btn></>}
      >
        <p className="mb-3 text-sm text-muted">
          {cancelFor?.paymentStatus === 'Paid' ? 'You already paid for this booking. The full amount goes back to your wallet.' : 'Your provider will be told right away.'}
        </p>
        <Field label="Reason (optional)"><Textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Plans changed" /></Field>
      </Modal>

      {/* Provider */}
      <Modal
        open={Boolean(provider)}
        onClose={() => setProvider(null)}
        title={provider?.businessName || provider?.name || ''}
        subtitle={provider?.serviceCategory}
        width={500}
        footer={<><Btn onClick={() => setProvider(null)}>Close</Btn><Btn variant="primary" onClick={() => { setProvider(null); openBooking(); }}>Book a service</Btn></>}
      >
        {provider && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <Avatar name={provider.businessName || provider.name} src={provider.avatarUrl} size={52} />
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700"><ShieldCheck size={14} />Verified Sahulat partner</span>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-canvas p-4">
              <div><dt className="text-xs text-muted">Service area</dt><dd className="font-semibold">{provider.area ? `${provider.area}, ` : ''}{provider.city || 'Pakistan'}</dd></div>
              <div><dt className="text-xs text-muted">Experience</dt><dd className="font-semibold">{provider.yearsExperience ? `${provider.yearsExperience} years` : 'Verified pro'}</dd></div>
              <div><dt className="text-xs text-muted">Rating</dt><dd className="font-semibold">{provider.totalReviews > 0 ? `${Number(provider.averageRating).toFixed(1)} (${provider.totalReviews})` : 'No reviews yet'}</dd></div>
              <div><dt className="text-xs text-muted">Jobs done</dt><dd className="font-semibold">{provider.completedJobs || 0}</dd></div>
            </dl>
            {(provider.bio || provider.shortDescription) && <p className="text-muted">{provider.bio || provider.shortDescription}</p>}
            {Array.isArray(provider.reviews) && provider.reviews.length > 0 && (
              <div className="space-y-2">
                <h3 className="font-display text-sm font-semibold">Recent reviews</h3>
                {provider.reviews.slice(0, 4).map((r) => (
                  <div key={r.id} className="rounded-xl border border-line-soft p-3">
                    <div className="flex justify-between text-[13px]"><b>{r.customerName}</b><span className="inline-flex items-center gap-1 font-semibold"><Star size={13} className="fill-sun text-sun" />{r.rating}/5</span></div>
                    {r.comment && <p className="mt-1 text-[13px] text-muted">{r.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Wallet receipt */}
      <Modal
        open={Boolean(txnReceipt)}
        onClose={() => setTxnReceipt(null)}
        title="Wallet receipt"
        subtitle={txnReceipt?.receiptNumber}
        width={440}
        footer={<><Btn icon={Printer} onClick={() => window.print()}>Print</Btn><Btn variant="dark" onClick={() => setTxnReceipt(null)}>Close</Btn></>}
      >
        {txnReceipt && (
          <dl className="space-y-2.5 text-sm">
            {[
              ['Transaction', txnReceipt.transactionId],
              ['Type', `${TXN_LABEL[txnReceipt.transactionType] || txnReceipt.transactionType}${txnReceipt.isDemoCredit ? ' (top-up)' : ''}`],
              ['Reference', txnReceipt.trackingId || 'Wallet'],
              ['Description', txnReceipt.serviceTitle],
              ['Amount', money(txnReceipt.amount)],
              txnReceipt.previousBalance != null && ['Balance', `${money(txnReceipt.previousBalance)} to ${money(txnReceipt.newBalance)}`],
              ['Date', fmtDateTime(txnReceipt.paidAt || txnReceipt.createdAt)]
            ].filter(Boolean).map(([k, v]) => (<div key={k} className="flex justify-between gap-4 border-b border-line-soft pb-2 last:border-0"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>))}
          </dl>
        )}
      </Modal>

      <QrReceiptModal
        isOpen={qr.isOpen}
        bookingId={qr.bookingId}
        initialData={qr.initialData}
        onClose={() => setQr({ isOpen: false, bookingId: null, initialData: null })}
        onNavigate={onNavigate}
      />

      <ReviewModal
        isOpen={Boolean(reviewBooking)}
        booking={reviewBooking}
        onClose={() => setReviewBooking(null)}
        onSubmitted={(res) => {
          if (res?.review) setMyReviews((p) => [res.review, ...p]);
          toast(res?.message || 'Thanks for rating this service.');
          bookingService.listVerifiedProviders().then(setProviders).catch(() => {});
        }}
      />
    </>
  );
}

export const CustomerDashboard = (props) => (
  <ToastProvider>
    <Dashboard {...props} />
  </ToastProvider>
);
