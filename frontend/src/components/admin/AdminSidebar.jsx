import React from 'react';
import {
  LayoutDashboard,
  ClipboardCheck,
  ShieldCheck,
  Users,
  CalendarCheck2,
  Layers,
  Wallet,
  BarChart3,
  ExternalLink,
  X
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'applications', label: 'Provider Apps', icon: ClipboardCheck, badgeKey: 'pendingProviders' },
  { id: 'providers', label: 'Verified Providers', icon: ShieldCheck },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck2 },
  { id: 'catalog', label: 'Services & Categories', icon: Layers },
  { id: 'payments', label: 'Payments & Wallet', icon: Wallet },
  { id: 'reports', label: 'Reports & Audit Logs', icon: BarChart3 }
];

export const AdminSidebar = ({
  activeTab,
  onSelectTab,
  pendingProvidersCount = 0,
  mobileOpen = false,
  onCloseMobile,
  onNavigate
}) => {
  const renderNavContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-stone-200">
      <div className="h-16 px-5 border-b border-stone-200 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-emerald-900 flex items-center justify-center text-white font-extrabold text-sm">
            S
          </span>
          <div>
            <div className="text-sm font-extrabold text-stone-900 tracking-tight leading-none">
              Sahulat
            </div>
            <div className="text-[11px] font-medium text-stone-500 mt-0.5">
              Admin Console
            </div>
          </div>
        </button>

        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation sidebar"
            className="lg:hidden p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav aria-label="Admin workspace navigation" className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const IconComp = item.icon;
          const isActive = activeTab === item.id;
          const showBadge = item.badgeKey === 'pendingProviders' && pendingProvidersCount > 0;

          return (
            <button
              key={item.id}
              id={`admin-nav-${item.id}`}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                if (onCloseMobile) onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isActive
                  ? 'bg-emerald-900 text-white'
                  : 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <IconComp
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-200' : 'text-stone-500'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>

              {showBadge && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[11px] font-bold tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-emerald-800 text-emerald-100'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {pendingProvidersCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-stone-200 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate && onNavigate('/')}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-stone-200 bg-[#faf9f6] hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer transition-colors"
        >
          <span>Public Marketplace</span>
          <ExternalLink className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {renderNavContent()}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          onClick={(e) => {
            if (e.target === e.currentTarget && onCloseMobile) onCloseMobile();
          }}
        >
          <div className="fixed inset-0 bg-stone-950/40" onClick={onCloseMobile} />
          <div className="relative w-64 max-w-[80vw] h-full z-10 shadow-xl">
            {renderNavContent()}
          </div>
        </div>
      )}
    </>
  );
};
