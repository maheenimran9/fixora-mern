import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  ClipboardCheck,
  Users,
  Briefcase,
  CalendarCheck2,
  Wrench,
  Layers,
  Wallet,
  QrCode,
  BarChart3,
  Bell,
  Settings,
  HelpCircle,
  Download,
  CheckCheck,
  Bell as BellIcon
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { adminService } from '../../services/adminService';
import { Shell } from '../../ui/Shell';
import { ToastProvider, Btn, Panel, PageHeader, Empty } from '../../ui/primitives';
import { useLive } from '../../hooks/useLive';
import { AccountSettingsPanel } from '../../components/dashboard/AccountSettingsPanel';
import { AdminNotificationDrawer } from '../../components/admin/AdminNotificationDrawer';
import { AdminOverviewTab } from '../../components/admin/AdminOverviewTab';
import { AdminAnalyticsTab } from '../../components/admin/AdminAnalyticsTab';
import { AdminProviderAppsTab } from '../../components/admin/AdminProviderAppsTab';
import { AdminVerifiedProvidersTab } from '../../components/admin/AdminVerifiedProvidersTab';
import { AdminCustomersTab } from '../../components/admin/AdminCustomersTab';
import { AdminBookingsTab } from '../../components/admin/AdminBookingsTab';
import { AdminCatalogTab } from '../../components/admin/AdminCatalogTab';
import { AdminPaymentsTab } from '../../components/admin/AdminPaymentsTab';
import { AdminQrReceiptsTab } from '../../components/admin/AdminQrReceiptsTab';
import { AdminReportsTab } from '../../components/admin/AdminReportsTab';

const TAB_TITLES = {
  overview: 'Overview',
  analytics: 'Analytics',
  applications: 'Provider Applications',
  customers: 'Customers',
  providers: 'Providers',
  bookings: 'Bookings',
  services: 'Services',
  categories: 'Categories',
  transactions: 'Transactions',
  receipts: 'QR Receipts',
  reports: 'Reports',
  notifications: 'Notifications',
  settings: 'Settings',
  help: 'Help & Support'
};

const AdminDashboardInner = ({ onNavigate }) => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [overview, setOverview] = useState(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState('');

  const [notifications, setNotifications] = useState([]);
  const [manualRefreshKey, setManualRefreshKey] = useState(0);

  const loadOverviewAndAlerts = useCallback(async () => {
    try {
      const [ov, notifRes] = await Promise.all([
        adminService.getOverview(),
        adminService.listNotifications()
      ]);
      setOverview(ov);
      setNotifications(notifRes.notifications || []);
      setOverviewError('');
    } catch (err) {
      setOverviewError(err.message || 'Unable to load Admin workspace overview.');
      throw err;
    } finally {
      setIsLoadingOverview(false);
    }
  }, []);

  // keeps overview numbers and the bell fresh (6s polling + socket events when available)
  const live = useLive(loadOverviewAndAlerts, { interval: 6000 });

  const handleManualRefresh = useCallback(() => {
    live.reload();
    setManualRefreshKey((c) => c + 1);
  }, [live]);

  if (!user) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const pendingProvidersCount = overview?.stats?.pendingProviders || 0;

  const handleLogout = async () => {
    await logout();
    if (onNavigate) onNavigate('/login');
  };

  const handleMarkNotifRead = async (id) => {
    try {
      await adminService.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await adminService.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore transient error
    }
  };

  const nav = [
    { group: 'Operations', items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'applications', label: 'Provider applications', icon: ClipboardCheck, badge: pendingProvidersCount || undefined },
      { id: 'bookings', label: 'Bookings', icon: CalendarCheck2 },
      { id: 'analytics', label: 'Analytics', icon: TrendingUp }
    ] },
    { group: 'People and catalog', items: [
      { id: 'customers', label: 'Customers', icon: Users },
      { id: 'providers', label: 'Providers', icon: Briefcase },
      { id: 'services', label: 'Services', icon: Wrench },
      { id: 'categories', label: 'Categories', icon: Layers }
    ] },
    { group: 'Money and records', items: [
      { id: 'transactions', label: 'Transactions', icon: Wallet },
      { id: 'receipts', label: 'QR receipts', icon: QrCode },
      { id: 'reports', label: 'Reports', icon: BarChart3 }
    ] },
    { group: 'Account', items: [
      { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount || undefined },
      { id: 'settings', label: 'Settings', icon: Settings },
      { id: 'help', label: 'Help and support', icon: HelpCircle }
    ] }
  ];

  return (
    <>
      <Shell
        brandSub="Super admin"
        nav={nav}
        active={activeTab}
        onSelect={setActiveTab}
        user={user}
        userSub="Administrator"
        onLogout={handleLogout}
        onNavigate={onNavigate}
        unread={unreadCount}
        onBell={() => setNotifDrawerOpen(true)}
        onRefresh={handleManualRefresh}
        refreshing={live.refreshing}
        updatedAt={live.updatedAt}
      >
        <div className="admin-legacy">
        <div key={manualRefreshKey}>
          {activeTab === 'overview' && (
            <AdminOverviewTab
              overview={overview}
              isLoading={isLoadingOverview}
              error={overviewError}
              onRetry={live.reload}
              onNavigateTab={setActiveTab}
              adminName={user.name}
            />
          )}

          {activeTab === 'analytics' && (
            <AdminAnalyticsTab overview={overview} isLoading={isLoadingOverview} />
          )}

          {activeTab === 'applications' && (
            <AdminProviderAppsTab onDataChanged={live.reload} />
          )}

          {activeTab === 'providers' && (
            <AdminVerifiedProvidersTab onDataChanged={live.reload} />
          )}

          {activeTab === 'customers' && (
            <AdminCustomersTab onDataChanged={live.reload} />
          )}

          {activeTab === 'bookings' && (
            <AdminBookingsTab
              onDataChanged={live.reload}
              onNavigate={onNavigate}
            />
          )}

          {(activeTab === 'services' || activeTab === 'categories') && (
            <AdminCatalogTab
              initialSubTab={activeTab === 'categories' ? 'categories' : 'services'}
              onDataChanged={live.reload}
            />
          )}

          {activeTab === 'transactions' && <AdminPaymentsTab />}

          {activeTab === 'receipts' && <AdminQrReceiptsTab onNavigate={onNavigate} />}

          {activeTab === 'reports' && <AdminReportsTab />}

          {activeTab === 'notifications' && (
            <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Marketplace Alerts</h2>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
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
                  No marketplace notifications yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => !n.isRead && handleMarkNotifRead(n.id)}
                      className={`w-full text-left py-3.5 px-3 rounded-xl transition-colors cursor-pointer ${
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

          {activeTab === 'settings' && <AccountSettingsPanel mode="settings" />}

          {activeTab === 'help' && <AccountSettingsPanel mode="help" />}
        </div>
        </div>
      </Shell>

      <AdminNotificationDrawer
        isOpen={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        notifications={notifications}
        onMarkRead={handleMarkNotifRead}
        onMarkAllRead={handleMarkAllRead}
      />
    </>
  );
};

export const AdminDashboard = (props) => (
  <ToastProvider>
    <AdminDashboardInner {...props} />
  </ToastProvider>
);
