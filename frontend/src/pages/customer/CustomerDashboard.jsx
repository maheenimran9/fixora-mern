import React, { useEffect, useState, useCallback, useMemo } from 'react';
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
  ArrowRight,
  Clock,
  CheckCircle2,
  XCircle,
  Download,
  ExternalLink,
  Plus,
  X,
  CheckCheck,
  Briefcase,
  History
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useSocket } from '../../hooks/useSocket';
import { bookingService } from '../../services/bookingService';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { AccountSettingsPanel } from '../../components/dashboard/AccountSettingsPanel';
import { QrReceiptModal } from '../../components/qr/QrReceiptModal';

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
  browse: 'Browse Services',
  bookings: 'My Bookings',
  track: 'Track Booking',
  receipts: 'QR Receipts',
  wallet: 'Wallet',
  transactions: 'Transactions',
  notifications: 'Notifications',
  profile: 'Profile',
  settings: 'Settings'
};

export const CustomerDashboard = ({ onNavigate, onOpenBooking }) => {
  const { user, logout, reloadUser } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');

  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [catalog, setCatalog] = useState({ services: [], categories: [] });
  const [receipts, setReceipts] = useState([]);
  const [walletData, setWalletData] = useState({
    walletBalance: 0,
    transactions: [],
    summary: { completedCount: 0, grossAmount: 0 }
  });

  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters & sub-states
  const [bookingStatusFilter, setBookingStatusFilter] = useState('All');
  const [browseCategory, setBrowseCategory] = useState('All');
  const [trackLookup, setTrackLookup] = useState('');
  const [topUpAmount, setTopUpAmount] = useState('2500');
  const [isToppingUp, setIsToppingUp] = useState(false);

  // Modals
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [qrModalState, setQrModalState] = useState({ isOpen: false, bookingId: null, initialData: null });

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true);
    try {
      const [myBookings, myNotifications, catalogData, myWallet, myReceipts] = await Promise.all([
        bookingService.listMyBookings(),
        bookingService.listNotifications(),
        bookingService.listCatalogData().catch(() => ({ services: [], categories: [] })),
        bookingService.getMyWallet().catch(() => ({
          walletBalance: 0,
          transactions: [],
          summary: { completedCount: 0, grossAmount: 0 }
        })),
        bookingService.listMyReceipts().catch(() => [])
      ]);
      setBookings(myBookings);
      setNotifications(myNotifications);
      setCatalog(catalogData);
      setWalletData(myWallet);
      setReceipts(myReceipts);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load your workspace.' });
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
    setSelectedBooking((prev) => (prev?.id === updated.id ? updated : prev));
    bookingService.listMyReceipts().then(setReceipts).catch(() => {});
    bookingService.getMyWallet().then(setWalletData).catch(() => {});
  }, []);

  const handleNotificationNew = useCallback((notification) => {
    setNotifications((prev) =>
      prev.some((n) => n.id === notification.id) ? prev : [notification, ...prev]
    );
  }, []);

  useSocket({
    onBookingCreated: handleBookingCreated,
    onBookingUpdated: handleBookingUpdated,
    onNotificationNew: handleNotificationNew
  });

  const activeBookings = useMemo(
    () =>
      bookings.filter((b) =>
        ['Requested', 'Accepted', 'On the way', 'In Progress'].includes(b.status)
      ),
    [bookings]
  );
  const pendingBookings = useMemo(
    () => bookings.filter((b) => b.status === 'Requested'),
    [bookings]
  );
  const completedBookings = useMemo(
    () => bookings.filter((b) => b.status === 'Completed'),
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingStatusFilter !== 'All' && b.status !== bookingStatusFilter) return false;
      if (q) {
        const hay = `${b.trackingId} ${b.serviceTitle} ${b.serviceCategory} ${b.providerBusinessName || b.providerName} ${b.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, bookingStatusFilter, searchQuery]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (catalog.services || []).filter((s) => {
      if (browseCategory !== 'All' && s.category !== browseCategory) return false;
      if (q) {
        const hay = `${s.title} ${s.category} ${s.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog.services, browseCategory, searchQuery]);

  const trackedBooking = useMemo(() => {
    const q = trackLookup.trim().toLowerCase();
    if (!q) return activeBookings[0] || bookings[0] || null;
    return (
      bookings.find(
        (b) =>
          b.trackingId.toLowerCase() === q ||
          b.trackingId.toLowerCase().includes(q) ||
          b.serviceTitle.toLowerCase().includes(q)
      ) || null
    );
  }, [trackLookup, activeBookings, bookings]);

  if (!user) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const currentActiveBooking = activeBookings[0] || bookings[0] || null;

  const handleLogout = async () => {
    await logout();
    onNavigate('/login');
  };

  const handleCancelBooking = async (bookingId) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await bookingService.cancelBooking(
        bookingId,
        cancelReason.trim() || 'Cancelled by customer'
      );
      handleBookingUpdated(res.booking);
      setCancellingId(null);
      setCancelReason('');
      setFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to cancel booking.' });
    }
  };

  const handleTopUp = async (e) => {
    e.preventDefault();
    setIsToppingUp(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await bookingService.topUpWallet(Number(topUpAmount));
      setWalletData((prev) => ({ ...prev, walletBalance: res.walletBalance }));
      await reloadUser();
      setFeedback({
        type: 'success',
        text: res.message || `Added PKR ${Number(topUpAmount).toLocaleString()} to your Sahulat wallet.`
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not top up wallet.' });
    } finally {
      setIsToppingUp(false);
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

  const navSections = [
    {
      title: 'MAIN MENU',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'browse', label: 'Browse Services', icon: Search },
        {
          id: 'bookings',
          label: 'My Bookings',
          icon: CalendarCheck2,
          badge: activeBookings.length
        },
        { id: 'track', label: 'Track Booking', icon: MapPin }
      ]
    },
    {
      title: 'RECEIPTS & WALLET',
      items: [
        { id: 'receipts', label: 'QR Receipts', icon: QrCode },
        { id: 'wallet', label: 'Wallet', icon: Wallet },
        { id: 'transactions', label: 'Transactions', icon: Receipt }
      ]
    },
    {
      title: 'GENERAL',
      items: [
        { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
        { id: 'profile', label: 'Profile', icon: User },
        { id: 'settings', label: 'Settings', icon: Settings }
      ]
    }
  ];

  const primaryAction = (
    <button
      type="button"
      id="btn-customer-new-booking"
      onClick={() => (onOpenBooking ? onOpenBooking() : setActiveTab('browse'))}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B6E4F] hover:bg-[#08553D] text-white text-xs font-bold cursor-pointer"
    >
      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
      <span>New Booking</span>
    </button>
  );

  const openQrForBooking = (bookingId, initialData = null) => {
    setQrModalState({ isOpen: true, bookingId, initialData });
  };

  return (
    <>
      <DashboardShell
        roleLabel="Customer Portal"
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
        searchPlaceholder="Search bookings, services, or press ⌘K..."
        breadcrumbTitle={TAB_TITLES[activeTab] || 'Overview'}
        welcomeTitle={
          activeTab === 'overview'
            ? `Welcome back, ${user.name.split(' ')[0]}`
            : TAB_TITLES[activeTab]
        }
        welcomeSubtitle={
          activeTab === 'overview'
            ? 'Track live home service bookings, QR passes, and your Sahulat wallet.'
            : `${user.area ? `${user.area}, ` : ''}${user.city || 'Pakistan'} · Verified Customer`
        }
        primaryAction={primaryAction}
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
            {/* 4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
              <button
                type="button"
                onClick={() => setActiveTab('bookings')}
                className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#CBEAD8] transition-colors cursor-pointer shadow-2xs"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Active Bookings</span>
                  <CalendarCheck2 className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                  {activeBookings.length}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {bookings.length} total bookings placed
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('bookings')}
                className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#CBEAD8] transition-colors cursor-pointer shadow-2xs"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Completed Bookings</span>
                  <CheckCircle2 className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
                </div>
                <div className="text-2xl font-extrabold text-[#0B6E4F] mt-2">
                  {completedBookings.length}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Verified completions on Sahulat
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('bookings')}
                className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#CBEAD8] transition-colors cursor-pointer shadow-2xs"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Pending Requests</span>
                  <Clock className="w-4 h-4 text-amber-600" aria-hidden="true" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                  {pendingBookings.length}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Awaiting provider confirmation
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('wallet')}
                className="text-left bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#CBEAD8] transition-colors cursor-pointer shadow-2xs"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Wallet Balance</span>
                  <Wallet className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
                </div>
                <div className="text-2xl font-extrabold text-[#0B6E4F] mt-2">
                  PKR {Number(walletData.walletBalance || 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Simulated customer balance · Top up
                </div>
              </button>
            </div>

            {/* Current Booking Status + Notifications */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Current Booking Status</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Real-time tracking for your latest service request
                    </p>
                  </div>
                  {currentActiveBooking && (
                    <button
                      type="button"
                      onClick={() => openQrForBooking(currentActiveBooking.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EBF7F0] hover:bg-[#DCF2E5] text-[#0B6E4F] text-xs font-bold cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>QR Receipt</span>
                    </button>
                  )}
                </div>

                {isLoading ? (
                  <div className="py-10 text-center text-xs text-slate-500">Loading booking...</div>
                ) : !currentActiveBooking ? (
                  <div className="py-8 px-4 rounded-xl bg-[#F6F7F9] border border-[#EAECEF] text-center space-y-3">
                    <p className="text-xs font-bold text-slate-800">No service bookings yet</p>
                    <p className="text-xs text-slate-500">
                      Lock in a verified plumber, electrician, AC technician, or cleaner in minutes.
                    </p>
                    <button
                      type="button"
                      onClick={() => (onOpenBooking ? onOpenBooking() : setActiveTab('browse'))}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B6E4F] text-white text-xs font-bold cursor-pointer"
                    >
                      <span>Book First Service</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#EAECEF] space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-extrabold text-[#0B6E4F]">
                            {currentActiveBooking.trackingId}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                              STATUS_BADGE[currentActiveBooking.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {currentActiveBooking.status}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mt-1">
                          {currentActiveBooking.serviceTitle}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Provider:{' '}
                          <strong className="text-slate-900">
                            {currentActiveBooking.providerBusinessName || currentActiveBooking.providerName}
                          </strong>
                        </p>
                      </div>
                      <div className="text-right text-xs tabular-nums">
                        <div className="font-bold text-slate-900">
                          {currentActiveBooking.scheduledDate}
                        </div>
                        <div className="text-slate-500">{currentActiveBooking.scheduledTime}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAECEF] text-xs">
                      <span className="font-bold text-slate-900 tabular-nums">
                        PKR {Number(currentActiveBooking.estimatedPrice || 0).toLocaleString()}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(currentActiveBooking)}
                          className="px-3 py-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTrackLookup(currentActiveBooking.trackingId);
                            setActiveTab('track');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#0B6E4F] text-white font-semibold cursor-pointer"
                        >
                          Live Timeline
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Recent Notifications */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
                    <span>Recent Notifications</span>
                  </h2>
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
                  <p className="text-xs text-slate-500 py-8 text-center bg-[#F6F7F9] rounded-xl">
                    Real-time booking alerts will appear here.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto">
                    {notifications.slice(0, 5).map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 rounded-xl border text-xs ${
                          n.isRead
                            ? 'bg-[#F6F7F9] border-[#EAECEF] text-slate-600'
                            : 'bg-[#EBF7F0]/70 border-[#CBEAD8] text-slate-900'
                        }`}
                      >
                        <div className="font-bold">{n.title}</div>
                        <p className="text-[11px] mt-0.5 leading-relaxed">{n.message}</p>
                        <div className="text-[10px] text-slate-400 mt-1 tabular-nums">
                          {new Date(n.createdAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recent Bookings Table + Recommended Services */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-slate-900">Recent Bookings</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bookings')}
                    className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>

                {bookings.length === 0 ? (
                  <p className="text-xs text-slate-500">No bookings placed yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {bookings.slice(0, 5).map((b) => (
                      <div
                        key={b.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(b)}
                          className="text-left min-w-0 flex-1 cursor-pointer group"
                        >
                          <div className="font-bold text-slate-900 group-hover:text-[#0B6E4F] truncate">
                            <span className="font-mono text-[#0B6E4F] mr-1.5">{b.trackingId}</span>
                            {b.serviceTitle}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {b.providerBusinessName || b.providerName} · {b.scheduledDate}
                          </div>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                              STATUS_BADGE[b.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {b.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => openQrForBooking(b.id)}
                            title="View QR Receipt"
                            className="p-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-[#EBF7F0] text-[#0B6E4F] cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-slate-900">Recommended Services</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('browse')}
                    className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
                  >
                    Browse catalog
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  {(catalog.services || []).slice(0, 4).map((srv) => (
                    <div
                      key={srv.id}
                      className="p-3 rounded-xl bg-[#F6F7F9] border border-[#EAECEF] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{srv.title}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {srv.category} · PKR {Number(srv.price || 0).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => (onOpenBooking ? onOpenBooking(srv.id) : setActiveTab('browse'))}
                        className="px-3 py-1.5 rounded-lg bg-[#0B6E4F] hover:bg-[#08553D] text-white font-bold shrink-0 cursor-pointer"
                      >
                        Book
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* BROWSE SERVICES TAB */}
        {activeTab === 'browse' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Active Sahulat Services</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a verified home service to book an instant slot
                </p>
              </div>
              <select
                value={browseCategory}
                onChange={(e) => setBrowseCategory(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#EAECEF] bg-white text-xs font-medium text-slate-900"
              >
                <option value="All">All Categories</option>
                {(catalog.categories || []).map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {filteredServices.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 bg-[#F6F7F9] rounded-xl">
                No active services match your search.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredServices.map((srv) => (
                  <div
                    key={srv.id}
                    className="p-4 rounded-2xl bg-[#F6F7F9] border border-[#EAECEF] flex flex-col justify-between gap-4"
                  >
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#EBF7F0] text-[#0B6E4F] text-[10px] font-bold">
                        {srv.category}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 mt-2">{srv.title}</h3>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{srv.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#EAECEF] text-xs">
                      <div className="tabular-nums">
                        <div className="font-extrabold text-slate-900">
                          PKR {Number(srv.price || 0).toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500">{srv.duration || '1–2 hrs'}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenBooking && onOpenBooking(srv.id)}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#0B6E4F] hover:bg-[#08553D] text-white font-bold cursor-pointer"
                      >
                        <span>Book Now</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MY BOOKINGS TAB */}
        {activeTab === 'bookings' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">My Bookings</h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Click any booking to inspect full details, timeline, or print your QR receipt
                </p>
              </div>
              <select
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#EAECEF] bg-white text-xs font-medium text-slate-900"
              >
                {['All', 'Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Rejected', 'Cancelled'].map(
                  (st) => (
                    <option key={st} value={st}>
                      {st === 'All' ? 'All Statuses' : st}
                    </option>
                  )
                )}
              </select>
            </div>

            {filteredBookings.length === 0 ? (
              <div className="py-12 text-center rounded-xl bg-[#F6F7F9] border border-[#EAECEF] text-xs text-slate-600">
                No bookings match the selected filter.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredBookings.map((booking) => {
                  const canCancel = ['Requested', 'Accepted'].includes(booking.status);
                  return (
                    <div
                      key={booking.id}
                      id={`customer-booking-${booking.trackingId}`}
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
                            Provider:{' '}
                            <strong className="text-slate-900">
                              {booking.providerBusinessName || booking.providerName}
                            </strong>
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

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAECEF]">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(booking)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            <History className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Details &amp; Timeline</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openQrForBooking(booking.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EBF7F0] hover:bg-[#DCF2E5] text-[#0B6E4F] text-xs font-bold cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>QR Receipt</span>
                          </button>
                        </div>

                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancellingId(cancellingId === booking.id ? null : booking.id);
                              setCancelReason('');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Cancel Booking</span>
                          </button>
                        )}
                      </div>

                      {cancellingId === booking.id && (
                        <div className="p-3 rounded-xl bg-white border border-[#EAECEF] space-y-2">
                          <input
                            type="text"
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Reason for cancelling (optional)"
                            className="w-full px-3 py-1.5 rounded-lg border border-[#EAECEF] text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleCancelBooking(booking.id)}
                              className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold cursor-pointer"
                            >
                              Confirm Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => setCancellingId(null)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
                            >
                              Keep Booking
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TRACK BOOKING TAB */}
        {activeTab === 'track' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Track Booking Status</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter your Tracking ID (e.g., SH-2026-...) or select a recent booking
                </p>
              </div>
              <input
                type="text"
                value={trackLookup}
                onChange={(e) => setTrackLookup(e.target.value)}
                placeholder="Search SH-2026-..."
                className="px-3.5 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-xs text-slate-900 w-full sm:w-64"
              />
            </div>

            {!trackedBooking ? (
              <div className="py-10 text-center rounded-xl bg-[#F6F7F9] text-xs text-slate-500">
                No matching booking found to track.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#EAECEF] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-sm font-extrabold text-[#0B6E4F]">
                      {trackedBooking.trackingId}
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {trackedBooking.serviceTitle} — {trackedBooking.status}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {trackedBooking.providerBusinessName || trackedBooking.providerName} ·{' '}
                      {trackedBooking.scheduledDate} · {trackedBooking.scheduledTime}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openQrForBooking(trackedBooking.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B6E4F] text-white text-xs font-bold cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Open QR Receipt &amp; Live Link</span>
                  </button>
                </div>

                <div className="border border-[#EAECEF] rounded-xl divide-y divide-slate-100 text-xs">
                  {(trackedBooking.statusHistory || []).map((entry, idx) => (
                    <div key={idx} className="p-3.5 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-900">
                          {entry.status}{' '}
                          <span className="text-slate-500 font-normal">({entry.changedByRole})</span>
                        </div>
                        {entry.note && <div className="text-slate-600 mt-0.5">{entry.note}</div>}
                      </div>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* QR RECEIPTS TAB */}
        {activeTab === 'receipts' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">My QR Booking Receipts</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every Sahulat booking includes a printable QR pass for privacy-safe live tracking
              </p>
            </div>

            {receipts.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-[#F6F7F9] text-xs text-slate-500">
                QR receipts will appear here as soon as you create a booking.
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
                          {booking.providerBusinessName || booking.providerName} · {booking.status}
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

        {/* WALLET TAB */}
        {activeTab === 'wallet' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EAECEF] p-6 shadow-2xs space-y-5">
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  Sahulat Simulated Wallet Balance
                </div>
                <div className="text-3xl font-extrabold text-[#0B6E4F] mt-2 tabular-nums">
                  PKR {Number(walletData.walletBalance || 0).toLocaleString()}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Simulated marketplace funds for seamless booking settlements.
                </p>
              </div>

              <form onSubmit={handleTopUp} className="space-y-3 pt-4 border-t border-[#EAECEF] text-xs">
                <label className="block font-bold text-slate-800">Add Simulated Funds (PKR)</label>
                <div className="flex flex-wrap gap-2">
                  {['1000', '2500', '5000', '10000'].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setTopUpAmount(amt)}
                      className={`px-3 py-1.5 rounded-lg border font-bold tabular-nums cursor-pointer ${
                        topUpAmount === amt
                          ? 'bg-[#EBF7F0] border-[#0B6E4F] text-[#0B6E4F]'
                          : 'bg-[#F6F7F9] border-[#EAECEF] text-slate-700'
                      }`}
                    >
                      PKR {Number(amt).toLocaleString()}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={100}
                    max={100000}
                    required
                    value={topUpAmount}
                    onChange={(e) => setTopUpAmount(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] text-slate-900 tabular-nums"
                  />
                  <button
                    type="submit"
                    disabled={isToppingUp}
                    className="px-4 py-2 rounded-xl bg-[#0B6E4F] hover:bg-[#08553D] text-white font-bold cursor-pointer"
                  >
                    {isToppingUp ? 'Adding...' : 'Add Funds'}
                  </button>
                </div>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EAECEF] p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Settlement Summary</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('transactions')}
                  className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
                >
                  Full ledger
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4 tabular-nums text-xs">
                <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]">
                  <div className="text-slate-500">Settled Bookings</div>
                  <div className="text-xl font-extrabold text-slate-900 mt-1">
                    {walletData.summary?.completedCount || 0}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]">
                  <div className="text-slate-500">Total Settled Value</div>
                  <div className="text-xl font-extrabold text-[#0B6E4F] mt-1">
                    PKR {Number(walletData.summary?.grossAmount || 0).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TRANSACTIONS TAB */}
        {activeTab === 'transactions' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">My Transactions</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Simulated payment receipts recorded on job completion
              </p>
            </div>

            {(walletData.transactions || []).length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-[#F6F7F9] text-xs text-slate-500">
                No completed settlement transactions yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#EAECEF] text-slate-500 font-semibold">
                      <th className="py-2.5 pr-3">Transaction / Receipt</th>
                      <th className="py-2.5 px-3">Booking</th>
                      <th className="py-2.5 px-3">Provider</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 pl-3 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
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
                        <td className="py-3 px-3 text-slate-700">{t.providerName}</td>
                        <td className="py-3 px-3 font-bold text-slate-900">
                          PKR {Number(t.amount || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-md bg-[#EBF7F0] text-[#0B6E4F] font-bold">
                            {t.paymentStatus}
                          </span>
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
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === 'notifications' && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Notifications</h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {unreadCount} unread update{unreadCount === 1 ? '' : 's'}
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

        {/* PROFILE & SETTINGS TABS */}
        {(activeTab === 'profile' || activeTab === 'settings') && (
          <AccountSettingsPanel mode="settings" />
        )}
      </DashboardShell>

      {/* Booking Detail Modal */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedBooking(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col border border-[#EAECEF] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAECEF] flex items-center justify-between">
              <div>
                <div className="text-xs font-mono font-bold text-[#0B6E4F]">
                  {selectedBooking.trackingId}
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedBooking.serviceTitle} — {selectedBooking.status}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F6F7F9] p-4 rounded-xl border border-[#EAECEF]">
                <div>
                  <span className="text-slate-500">Provider:</span>{' '}
                  <strong className="text-slate-900">
                    {selectedBooking.providerBusinessName || selectedBooking.providerName}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Schedule:</span>{' '}
                  <strong className="text-slate-900 tabular-nums">
                    {selectedBooking.scheduledDate} · {selectedBooking.scheduledTime}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Estimate:</span>{' '}
                  <strong className="text-[#0B6E4F] tabular-nums">
                    PKR {Number(selectedBooking.estimatedPrice || 0).toLocaleString()}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Category:</span>{' '}
                  <strong className="text-slate-900">{selectedBooking.serviceCategory}</strong>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-500">Address:</span>{' '}
                  <strong className="text-slate-900">{selectedBooking.address}</strong>
                </div>
              </div>

              <div>
                <div className="font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                  <span>Status Timeline</span>
                </div>
                <div className="border border-[#EAECEF] rounded-xl divide-y divide-slate-100">
                  {(selectedBooking.statusHistory || []).map((entry, idx) => (
                    <div key={idx} className="p-3 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-900">
                          {entry.status}{' '}
                          <span className="text-slate-500 font-normal">({entry.changedByRole})</span>
                        </div>
                        {entry.note && <div className="text-slate-600 mt-0.5">{entry.note}</div>}
                      </div>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#EAECEF] bg-[#F6F7F9] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => openQrForBooking(selectedBooking.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B6E4F] text-white text-xs font-bold cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                <span>View &amp; Download QR Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="px-3.5 py-2 rounded-xl border border-[#EAECEF] bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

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
