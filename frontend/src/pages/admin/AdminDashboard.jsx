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
  CheckCheck
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useSocket } from '../../hooks/useSocket';
import { adminService } from '../../services/adminService';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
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

export const AdminDashboard = ({ onNavigate }) => {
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
    setOverviewError('');
    try {
      const [ov, notifRes] = await Promise.all([
        adminService.getOverview(),
        adminService.listNotifications()
      ]);
      setOverview(ov);
      setNotifications(notifRes.notifications || []);
    } catch (err) {
      setOverviewError(err.message || 'Unable to load Admin workspace overview.');
    } finally {
      setIsLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    loadOverviewAndAlerts();
  }, [loadOverviewAndAlerts]);

  const handleManualRefresh = useCallback(() => {
    loadOverviewAndAlerts();
    setManualRefreshKey((c) => c + 1);
  }, [loadOverviewAndAlerts]);

  const handleNewNotification = useCallback((notification) => {
    if (!notification?.id) return;
    setNotifications((prev) => {
      if (prev.some((n) => n.id === notification.id)) return prev;
      return [notification, ...prev];
    });
  }, []);

  useSocket({
    onNotificationNew: handleNewNotification,
    onAdminProviderApplied: loadOverviewAndAlerts,
    onAdminBookingCreated: loadOverviewAndAlerts,
    onAdminBookingUpdated: loadOverviewAndAlerts,
    onAdminTransactionCreated: loadOverviewAndAlerts
  });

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

  const navSections = [
    {
      title: 'MAIN MENU',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'analytics', label: 'Analytics', icon: TrendingUp },
        {
          id: 'applications',
          label: 'Provider Applications',
          icon: ClipboardCheck,
          badge: pendingProvidersCount
        },
        { id: 'bookings', label: 'Bookings', icon: CalendarCheck2 }
      ]
    },
    {
      title: 'MANAGEMENT',
      items: [
        { id: 'customers', label: 'Customers', icon: Users },
        { id: 'providers', label: 'Providers', icon: Briefcase },
        { id: 'services', label: 'Services', icon: Wrench },
        { id: 'categories', label: 'Categories', icon: Layers },
        { id: 'transactions', label: 'Transactions', icon: Wallet },
        { id: 'receipts', label: 'QR Receipts', icon: QrCode },
        { id: 'reports', label: 'Reports', icon: BarChart3 }
      ]
    },
    {
      title: 'GENERAL',
      items: [
        {
          id: 'notifications',
          label: 'Notifications',
          icon: Bell,
          badge: unreadCount
        },
        { id: 'settings', label: 'Settings', icon: Settings },
        { id: 'help', label: 'Help & Support', icon: HelpCircle }
      ]
    }
  ];

  const primaryAction = (
    <button
      type="button"
      onClick={() => adminService.downloadReportCsv({ type: 'bookings' }).catch(() => {})}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
    >
      <Download className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Export</span>
    </button>
  );

  return (
    <>
      <DashboardShell
        roleLabel="Super Admin"
        user={user}
        navSections={navSections}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLogout={handleLogout}
        onNavigate={onNavigate}
        onRefresh={handleManualRefresh}
        unreadCount={unreadCount}
        onBellClick={() => setNotifDrawerOpen(true)}
        onHelpClick={() => setActiveTab('help')}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search sections or press ⌘K..."
        breadcrumbTitle={TAB_TITLES[activeTab] || 'Overview'}
        welcomeTitle={activeTab === 'overview' ? 'Welcome back, Admin' : TAB_TITLES[activeTab]}
        welcomeSubtitle={
          activeTab === 'overview'
            ? 'Monitor and manage your Sahulat marketplace.'
            : 'Real-time marketplace operations & controls.'
        }
        primaryAction={primaryAction}
      >
        <div key={manualRefreshKey}>
          {activeTab === 'overview' && (
            <AdminOverviewTab
              overview={overview}
              isLoading={isLoadingOverview}
              error={overviewError}
              onRetry={loadOverviewAndAlerts}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'analytics' && (
            <AdminAnalyticsTab overview={overview} isLoading={isLoadingOverview} />
          )}

          {activeTab === 'applications' && (
            <AdminProviderAppsTab onDataChanged={loadOverviewAndAlerts} />
          )}

          {activeTab === 'providers' && (
            <AdminVerifiedProvidersTab onDataChanged={loadOverviewAndAlerts} />
          )}

          {activeTab === 'customers' && (
            <AdminCustomersTab onDataChanged={loadOverviewAndAlerts} />
          )}

          {activeTab === 'bookings' && (
            <AdminBookingsTab
              onDataChanged={loadOverviewAndAlerts}
              onNavigate={onNavigate}
            />
          )}

          {(activeTab === 'services' || activeTab === 'categories') && (
            <AdminCatalogTab
              initialSubTab={activeTab === 'categories' ? 'categories' : 'services'}
              onDataChanged={loadOverviewAndAlerts}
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
      </DashboardShell>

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
