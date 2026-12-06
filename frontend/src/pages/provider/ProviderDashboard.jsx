import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  CalendarClock,
  CheckCircle2,
  Wallet,
  Clock,
  QrCode,
  Bell,
  Briefcase,
  Settings,
  MapPin,
  XCircle,
  ArrowRight,
  Download,
  ExternalLink,
  CheckCheck,
  History
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useSocket } from '../../hooks/useSocket';
import { bookingService } from '../../services/bookingService';
import { authService } from '../../services/authService';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { AccountSettingsPanel } from '../../components/dashboard/AccountSettingsPanel';
import { QrReceiptModal } from '../../components/qr/QrReceiptModal';

const NEXT_STAGE_MAP = {
  Accepted: { nextStatus: 'On the way', label: 'Mark On the way' },
  'On the way': { nextStatus: 'In Progress', label: 'Start Job' },
  'In Progress': { nextStatus: 'Completed', label: 'Mark Completed' }
};

const STATUS_BADGE = {
  Requested: 'bg-amber-50 text-amber-800 border-amber-200',
  Accepted: 'bg-sky-50 text-sky-800 border-sky-200',
  'On the way': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'In Progress': 'bg-violet-50 text-violet-800 border-violet-200',
  Completed: 'bg-[#EBF7F0] text-[#0B6E4F] border-[#CBEAD8]',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Cancelled: 'bg-slate-100 text-slate-700 border-slate-200'
};

const TAB_TITLES = {
  overview: 'Overview',
  requests: 'Job Requests',
  active: 'Active Jobs',
  completed: 'Completed Jobs',
  earnings: 'Earnings',
  availability: 'Availability',
  receipts: 'QR Receipts',
  notifications: 'Notifications',
  profile: 'Business Profile',
  settings: 'Settings'
};

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const ProviderDashboard = ({ onNavigate }) => {
  const { user, logout, reloadUser } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');

  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [walletData, setWalletData] = useState({
    transactions: [],
    summary: { completedCount: 0, grossAmount: 0, platformFees: 0, providerEarnings: 0 }
  });

  const [expandedHistoryId, setExpandedHistoryId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [isLoading, setIsLoading] = useState(true);

  const [availForm, setAvailForm] = useState({
    isAvailable: true,
    workingHours: '09:00 AM - 07:00 PM',
    availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  });
  const [savingAvail, setSavingAvail] = useState(false);

  const [qrModalState, setQrModalState] = useState({ isOpen: false, bookingId: null, initialData: null });

  useEffect(() => {
    if (!user) return;
    setAvailForm({
      isAvailable: user.isAvailable !== false,
      workingHours: user.workingHours || '09:00 AM - 07:00 PM',
      availabilityDays: Array.isArray(user.availabilityDays) && user.availabilityDays.length
        ? user.availabilityDays
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    });
  }, [user]);

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true);
    try {
      const [assigned, alerts, myWallet, myReceipts] = await Promise.all([
        bookingService.listMyBookings(),
        bookingService.listNotifications(),
        bookingService.getMyWallet().catch(() => ({
          transactions: [],
          summary: { completedCount: 0, grossAmount: 0, platformFees: 0, providerEarnings: 0 }
        })),
        bookingService.listMyReceipts().catch(() => [])
      ]);
      setBookings(assigned);
      setNotifications(alerts);
      setWalletData(myWallet);
      setReceipts(myReceipts);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load provider workspace.' });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleBookingCreated = useCallback((newBooking) => {
    setBookings((prev) =>
      prev.some((b) => b.id === newBooking.id) ? prev : [newBooking, ...prev]
    );
    bookingService.listMyReceipts().then(setReceipts).catch(() => {});
  }, []);

  const handleBookingUpdated = useCallback((updated) => {
    setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    bookingService.listMyReceipts().then(setReceipts).catch(() => {});
    bookingService.getMyWallet().then(setWalletData).catch(() => {});
  }, []);

  const handleNotificationNew = useCallback((alert) => {
    setNotifications((prev) =>
      prev.some((n) => n.id === alert.id) ? prev : [alert, ...prev]
    );
  }, []);

  useSocket({
    onBookingCreated: handleBookingCreated,
    onBookingUpdated: handleBookingUpdated,
    onNotificationNew: handleNotificationNew
  });

  const requestedJobs = useMemo(
    () => bookings.filter((b) => b.status === 'Requested'),
    [bookings]
  );
  const activeJobs = useMemo(
    () => bookings.filter((b) => ['Accepted', 'On the way', 'In Progress'].includes(b.status)),
    [bookings]
  );
  const completedJobs = useMemo(
    () => bookings.filter((b) => b.status === 'Completed'),
    [bookings]
  );

  const filterBySearch = useCallback(
    (list) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return list;
      return list.filter((b) =>
        `${b.trackingId} ${b.serviceTitle} ${b.customerName} ${b.address}`.toLowerCase().includes(q)
      );
    },
    [searchQuery]
  );

  if (!user) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleLogout = async () => {
    await logout();
    onNavigate('/login');
  };

  const handleAccept = async (bookingId) => {
    setBusyId(bookingId);
    setFeedback({ type: '', text: '' });
    try {
      const res = await bookingService.acceptBooking(bookingId);
      handleBookingUpdated(res.booking);
      setFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not accept booking.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (bookingId) => {
    if (rejectReason.trim().length < 4) {
      setFeedback({ type: 'error', text: 'Please provide a brief reason for declining.' });
      return;
    }
    setBusyId(bookingId);
    setFeedback({ type: '', text: '' });
    try {
      const res = await bookingService.rejectBooking(bookingId, rejectReason.trim());
      handleBookingUpdated(res.booking);
      setRejectingId(null);
      setRejectReason('');
      setFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not decline booking.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvanceStatus = async (bookingId, nextStatus) => {
    setBusyId(bookingId);
    setFeedback({ type: '', text: '' });
    try {
      const res = await bookingService.updateBookingStatus(bookingId, nextStatus);
      handleBookingUpdated(res.booking);
      setFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Status update failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (bookingId) => {
    setBusyId(bookingId);
    setFeedback({ type: '', text: '' });
    try {
      const res = await bookingService.cancelBooking(
        bookingId,
        'Cancelled by service provider'
      );
      handleBookingUpdated(res.booking);
      setFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Cancellation failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAvailability = async (e) => {
    e.preventDefault();
    setSavingAvail(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await authService.updateProfile(availForm);
      await reloadUser();
      setFeedback({
        type: 'success',
        text: res.message || 'Provider availability preferences saved.'
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not update availability.' });
    } finally {
      setSavingAvail(false);
    }
  };

  const handleMarkNotifRead = async (id) => {
    try {
      await bookingService.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await bookingService.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore transient error
    }
  };

  const openQrForBooking = (bookingId, initialData = null) => {
    setQrModalState({ isOpen: true, bookingId, initialData });
  };

  const renderBookingCards = (list, emptyTitle, emptySubtitle) => {
    const rows = filterBySearch(list);
    if (isLoading) {
      return (
        <div className="py-10 text-center text-xs text-slate-500">
          Loading assigned jobs...
        </div>
      );
    }
    if (rows.length === 0) {
      return (
        <div className="py-10 text-center rounded-xl bg-[#F6F7F9] border border-[#EAECEF] px-4">
          <p className="text-sm font-bold text-slate-800">{emptyTitle}</p>
          <p className="text-xs text-slate-500 mt-1">{emptySubtitle}</p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {rows.map((booking) => {
          const stageAction = NEXT_STAGE_MAP[booking.status];
          const isBusy = busyId === booking.id;
          const canCancel = ['Accepted', 'On the way'].includes(booking.status);
          const showHistory = expandedHistoryId === booking.id;

          return (
            <div
              key={booking.id}
              id={`provider-booking-${booking.trackingId}`}
              className="p-4 sm:p-5 rounded-2xl bg-[#F6F7F9] border border-[#EAECEF] space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-extrabold text-[#0B6E4F]">
                      {booking.trackingId}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                        STATUS_BADGE[booking.status] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-1">
                    {booking.serviceTitle}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Customer: <strong className="text-slate-900">{booking.customerName}</strong>{' '}
                    {booking.customerPhone ? `· ${booking.customerPhone}` : ''}
                  </p>
                </div>

                <div className="text-right text-xs tabular-nums">
                  <div className="font-bold text-slate-900">{booking.scheduledDate}</div>
                  <div className="text-slate-500">{booking.scheduledTime}</div>
                  <div className="font-bold text-[#0B6E4F] mt-0.5">
                    PKR {Number(booking.estimatedPrice || 0).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-600 flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{booking.address}</span>
              </div>

              {booking.description && (
                <p className="text-xs text-slate-600 bg-white border border-[#EAECEF] rounded-xl p-3">
                  {booking.description}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAECEF]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedHistoryId(showHistory ? null : booking.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {showHistory ? 'Hide Timeline' : `Timeline (${booking.statusHistory?.length || 0})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openQrForBooking(booking.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EBF7F0] text-[#0B6E4F] text-xs font-bold cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>QR Receipt</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {booking.status === 'Requested' && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAccept(booking.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0B6E4F] hover:bg-[#08553D] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectingId(rejectingId === booking.id ? null : booking.id);
                          setRejectReason('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Decline</span>
                      </button>
                    </>
                  )}

                  {stageAction && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAdvanceStatus(booking.id, stageAction.nextStatus)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      <span>{stageAction.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}

                  {canCancel && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCancel(booking.id)}
                      className="px-3 py-1.5 rounded-xl border border-[#EAECEF] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              {rejectingId === booking.id && (
                <div className="p-3 rounded-xl bg-white border border-[#EAECEF] space-y-2">
                  <input
                    type="text"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Brief reason for declining (required)"
                    className="w-full px-3 py-1.5 rounded-lg border border-[#EAECEF] text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReject(booking.id)}
                      className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirm Decline
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectingId(null)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {showHistory && (
                <div className="pt-2 space-y-2 border-t border-[#EAECEF]">
                  {(booking.statusHistory || []).map((item, idx) => (
                    <div
                      key={`${item.status}-${idx}`}
                      className="flex items-start justify-between gap-2 text-[11px] text-slate-600"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{item.status}</span>{' '}
                        <span>({item.changedByRole})</span>
                        {item.note && <span className="text-slate-500"> — {item.note}</span>}
                      </div>
                      <span className="text-slate-400 shrink-0 tabular-nums">
                        {new Date(item.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const navSections = [
    {
      title: 'MAIN MENU',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        {
          id: 'requests',
          label: 'Job Requests',
          icon: ClipboardList,
          badge: requestedJobs.length
        },
        {
          id: 'active',
          label: 'Active Jobs',
          icon: CalendarClock,
          badge: activeJobs.length
        },
        { id: 'completed', label: 'Completed Jobs', icon: CheckCircle2 }
      ]
    },
    {
      title: 'OPERATIONS',
      items: [
        { id: 'earnings', label: 'Earnings', icon: Wallet },
        { id: 'availability', label: 'Availability', icon: Clock },
        { id: 'receipts', label: 'QR Receipts', icon: QrCode }
      ]
    },
    {
      title: 'GENERAL',
      items: [
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
        { id: 'profile', label: 'Business Profile', icon: Briefcase },
        { id: 'settings', label: 'Settings', icon: Settings }
      ]
    }
  ];

  const availabilityBadge = (
    <button
      type="button"
      onClick={() => setActiveTab('availability')}
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
        user.isAvailable !== false
          ? 'bg-[#EBF7F0] border-[#CBEAD8] text-[#0B6E4F]'
          : 'bg-slate-100 border-slate-200 text-slate-600'
      }`}
    >
      <span>{user.isAvailable !== false ? 'Available for Jobs' : 'Paused'}</span>
    </button>
  );

  return (
    <>
      <DashboardShell
        roleLabel="Service Partner"
        user={user}
        navSections={navSections}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLogout={handleLogout}
        onNavigate={onNavigate}
        onRefresh={loadWorkspace}
        unreadCount={unreadCount}
        onBellClick={() => setActiveTab('notifications')}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search jobs by ID, customer, or press ⌘K..."
        breadcrumbTitle={TAB_TITLES[activeTab] || 'Overview'}
        welcomeTitle={
          activeTab === 'overview'
            ? user.businessName || user.name
            : TAB_TITLES[activeTab]
        }
        welcomeSubtitle={
          activeTab === 'overview'
            ? `${user.serviceCategory} · ${user.area}, ${user.city} · Approved Sahulat Partner`
            : `${user.serviceCategory} · ${user.city}`
        }
        primaryAction={availabilityBadge}
      >
        {feedback.text && (
          <div
            role="status"
            className={`p-3.5 rounded-xl border text-xs font-medium ${
              feedback.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-[#EBF7F0] border-[#CBEAD8] text-[#0B6E4F]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 tabular-nums">
              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#CBEAD8] cursor-pointer shadow-2xs"
              >
                <div className="text-xs font-semibold text-slate-500">Total Jobs</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">{bookings.length}</div>
                <div className="text-[11px] text-slate-500 mt-1">All assigned history</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#CBEAD8] cursor-pointer shadow-2xs"
              >
                <div className="text-xs font-semibold text-slate-500">Pending Requests</div>
                <div className="text-2xl font-extrabold text-amber-700 mt-2">
                  {requestedJobs.length}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Need response</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('active')}
                className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#CBEAD8] cursor-pointer shadow-2xs"
              >
                <div className="text-xs font-semibold text-slate-500">Active Jobs</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">{activeJobs.length}</div>
                <div className="text-[11px] text-slate-500 mt-1">In progress pipeline</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('completed')}
                className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#CBEAD8] cursor-pointer shadow-2xs"
              >
                <div className="text-xs font-semibold text-slate-500">Completed Jobs</div>
                <div className="text-2xl font-extrabold text-[#0B6E4F] mt-2">
                  {completedJobs.length}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Finished services</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('earnings')}
                className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#CBEAD8] cursor-pointer shadow-2xs"
              >
                <div className="text-xs font-semibold text-slate-500">Simulated Earnings</div>
                <div className="text-2xl font-extrabold text-[#0B6E4F] mt-2">
                  PKR {Number(walletData.summary?.providerEarnings || 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Net after 10% platform fee</div>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    Incoming Requests &amp; Active Pipeline
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('active')}
                    className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
                  >
                    Manage all
                  </button>
                </div>
                {renderBookingCards(
                  [...requestedJobs, ...activeJobs].slice(0, 4),
                  'No active requests right now',
                  `New customer bookings in ${user.area}, ${user.city} appear here automatically.`
                )}
              </div>

              <div className="lg:col-span-4 space-y-5">
                <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Availability Snapshot</h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('availability')}
                      className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#EAECEF] space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Status</span>
                      <span className="font-bold text-[#0B6E4F]">
                        {user.isAvailable !== false ? 'Accepting Bookings' : 'Paused'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Hours</span>
                      <span className="font-semibold text-slate-800">{availForm.workingHours}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Days</span>
                      <span className="font-semibold text-slate-800">
                        {availForm.availabilityDays.join(', ')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-900">Job Alerts</h3>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500">No job alerts yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.slice(0, 4).map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 rounded-xl border text-xs ${
                            n.isRead
                              ? 'bg-[#F6F7F9] border-[#EAECEF] text-slate-600'
                              : 'bg-[#EBF7F0]/70 border-[#CBEAD8] text-slate-900'
                          }`}
                        >
                          <div className="font-bold">{n.title}</div>
                          <p className="text-[11px] mt-0.5">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* JOB REQUESTS TAB */}
        {activeTab === 'requests' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">New Job Requests</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Accept or decline incoming service slots promptly
              </p>
            </div>
            {renderBookingCards(
              requestedJobs,
              'No pending job requests',
              'You have responded to all incoming service requests.'
            )}
          </div>
        )}

        {/* ACTIVE JOBS TAB */}
        {activeTab === 'active' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Active Jobs</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Advance job stages sequentially (Accepted → On the way → In Progress → Completed)
              </p>
            </div>
            {renderBookingCards(
              activeJobs,
              'No active jobs in progress',
              'Accepted jobs appear here until marked completed.'
            )}
          </div>
        )}

        {/* COMPLETED JOBS TAB */}
        {activeTab === 'completed' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Completed Jobs Archive</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Verified completed services and downloadable QR receipts
              </p>
            </div>
            {renderBookingCards(
              completedJobs,
              'No completed jobs yet',
              'Completed bookings automatically settle earnings to your ledger.'
            )}
          </div>
        )}

        {/* EARNINGS TAB */}
        {activeTab === 'earnings' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
              <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
                <div className="text-xs font-semibold text-slate-500">Net Provider Earnings</div>
                <div className="text-2xl font-extrabold text-[#0B6E4F] mt-2">
                  PKR {Number(walletData.summary?.providerEarnings || 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {walletData.summary?.completedCount || 0} completed settlements
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
                <div className="text-xs font-semibold text-slate-500">Gross Job Value</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                  PKR {Number(walletData.summary?.grossAmount || 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Total billed booking estimates</div>
              </div>
              <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
                <div className="text-xs font-semibold text-slate-500">Platform Commission (10%)</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                  PKR {Number(walletData.summary?.platformFees || 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Marketplace support &amp; verification</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs">
              <h2 className="text-base font-bold text-slate-900 mb-4">Earnings Ledger</h2>
              {(walletData.transactions || []).length === 0 ? (
                <div className="py-10 text-center rounded-xl bg-[#F6F7F9] text-xs text-slate-500">
                  No settled earnings recorded yet. Mark an active job Completed to record earnings.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-[#EAECEF] text-slate-500 font-semibold">
                        <th className="py-2.5 pr-3">Transaction / Receipt</th>
                        <th className="py-2.5 px-3">Booking</th>
                        <th className="py-2.5 px-3">Customer</th>
                        <th className="py-2.5 px-3">Gross</th>
                        <th className="py-2.5 px-3">Net Earning</th>
                        <th className="py-2.5 pl-3 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {walletData.transactions.map((t) => (
                        <tr key={t.id}>
                          <td className="py-3 pr-3 font-mono">
                            <div className="font-bold text-slate-900">{t.transactionId}</div>
                            <div className="text-[11px] text-slate-500">{t.receiptNumber}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-mono font-bold text-[#0B6E4F]">{t.trackingId}</div>
                            <div className="text-[11px] text-slate-500">{t.serviceTitle}</div>
                          </td>
                          <td className="py-3 px-3 text-slate-700">{t.customerName}</td>
                          <td className="py-3 px-3 text-slate-600">
                            PKR {Number(t.amount || 0).toLocaleString()}
                          </td>
                          <td className="py-3 px-3 font-bold text-[#0B6E4F]">
                            PKR {Number(t.providerEarning || 0).toLocaleString()}
                          </td>
                          <td className="py-3 pl-3 text-right text-slate-500">
                            {new Date(t.paidAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* AVAILABILITY TAB */}
        {activeTab === 'availability' && (
          <form
            onSubmit={handleSaveAvailability}
            className="bg-white rounded-2xl border border-[#EAECEF] p-6 shadow-2xs max-w-2xl space-y-5 text-xs"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">Service Availability Controls</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pause or resume incoming customer bookings and set your working hours
              </p>
            </div>

            <label className="flex items-center justify-between p-4 rounded-xl bg-[#F6F7F9] border border-[#EAECEF] cursor-pointer">
              <div>
                <div className="font-bold text-slate-900">Accepting New Booking Requests</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  When disabled, customers will not see your profile in instant booking slots
                </div>
              </div>
              <input
                type="checkbox"
                checked={availForm.isAvailable}
                onChange={(e) => setAvailForm({ ...availForm, isAvailable: e.target.checked })}
                className="w-4 h-4 accent-[#0B6E4F]"
              />
            </label>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">Working Hours</label>
              <input
                type="text"
                value={availForm.workingHours}
                onChange={(e) => setAvailForm({ ...availForm, workingHours: e.target.value })}
                placeholder="09:00 AM - 07:00 PM"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-slate-900"
              />
            </div>

            <div>
              <div className="font-semibold text-slate-700 mb-2">Active Service Days</div>
              <div className="flex flex-wrap gap-2">
                {ALL_DAYS.map((day) => {
                  const selected = availForm.availabilityDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setAvailForm((prev) => ({
                          ...prev,
                          availabilityDays: selected
                            ? prev.availabilityDays.filter((d) => d !== day)
                            : [...prev.availabilityDays, day]
                        }))
                      }
                      className={`px-3.5 py-2 rounded-xl border font-bold cursor-pointer ${
                        selected
                          ? 'bg-[#EBF7F0] border-[#0B6E4F] text-[#0B6E4F]'
                          : 'bg-[#F6F7F9] border-[#EAECEF] text-slate-600'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingAvail}
              className="px-4 py-2.5 rounded-xl bg-[#0B6E4F] hover:bg-[#08553D] text-white font-bold cursor-pointer"
            >
              {savingAvail ? 'Saving Availability...' : 'Save Availability Settings'}
            </button>
          </form>
        )}

        {/* QR RECEIPTS TAB */}
        {activeTab === 'receipts' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">Booking QR Receipts</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Print or share official Sahulat verification passes for your assigned bookings
              </p>
            </div>

            {receipts.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-[#F6F7F9] text-xs text-slate-500">
                QR receipts appear automatically when bookings are assigned to you.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {receipts.map((item) => {
                  const { booking, receipt, qrDataUrl } = item;
                  const isRevoked = receipt.status === 'Revoked';
                  return (
                    <div
                      key={receipt.id}
                      className="p-4 rounded-2xl bg-[#F6F7F9] border border-[#EAECEF] flex items-center gap-4"
                    >
                      <div className="w-24 h-24 rounded-xl bg-white border border-[#EAECEF] p-2 shrink-0 flex items-center justify-center">
                        {qrDataUrl && (
                          <img
                            src={qrDataUrl}
                            alt={`QR ${booking.trackingId}`}
                            className={`w-full h-full ${isRevoked ? 'opacity-25 grayscale' : ''}`}
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#0B6E4F]">
                            {booking.trackingId}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {receipt.receiptNumber}
                          </span>
                        </div>
                        <div className="font-bold text-slate-900 truncate">{booking.serviceTitle}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {booking.scheduledDate} · {booking.status}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => openQrForBooking(booking.id, item)}
                            className="px-2.5 py-1 rounded-lg bg-[#0B6E4F] text-white font-semibold cursor-pointer"
                          >
                            View / Print
                          </button>
                          {!isRevoked && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  bookingService.downloadBookingReceipt(booking.id, 'svg')
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#EAECEF] bg-white text-slate-700 font-semibold cursor-pointer"
                              >
                                <Download className="w-3 h-3" aria-hidden="true" />
                                <span>SVG</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onNavigate(`/track/${receipt.publicToken}`)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CBEAD8] bg-[#EBF7F0] text-[#0B6E4F] font-semibold cursor-pointer"
                              >
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                <span>Track</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === 'notifications' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Job Notifications</h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {unreadCount} unread alert{unreadCount === 1 ? '' : 's'}
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EBF7F0] text-[#0B6E4F] text-xs font-bold cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center bg-[#F6F7F9] rounded-xl">
                No notifications yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => !n.isRead && handleMarkNotifRead(n.id)}
                    className={`w-full text-left py-3.5 px-3 rounded-xl cursor-pointer ${
                      n.isRead ? 'bg-white' : 'bg-[#EBF7F0]/55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{n.title}</span>
                      {!n.isRead && (
                        <span className="px-2 py-0.5 rounded-md bg-[#0B6E4F] text-white text-[10px] font-bold">
                          New
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                    <div className="text-[10px] text-slate-400 mt-1 tabular-nums">
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* BUSINESS PROFILE & SETTINGS TABS */}
        {(activeTab === 'profile' || activeTab === 'settings') && (
          <AccountSettingsPanel mode="settings" />
        )}
      </DashboardShell>

      <QrReceiptModal
        isOpen={qrModalState.isOpen}
        bookingId={qrModalState.bookingId}
        initialData={qrModalState.initialData}
        onClose={() => setQrModalState({ isOpen: false, bookingId: null, initialData: null })}
        onNavigate={onNavigate}
      />
    </>
  );
};
