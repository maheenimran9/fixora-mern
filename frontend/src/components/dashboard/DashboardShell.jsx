import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  HelpCircle,
  ChevronsLeft,
  ChevronsRight,
  Menu,
  X,
  ChevronDown,
  LogOut,
  ExternalLink,
  RefreshCw,
  Settings,
  Calendar
} from 'lucide-react';
import { resolveApiUrl } from '../../services/api';

function getInitials(name) {
  const parts = String(name || 'S')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const DashboardShell = ({
  roleLabel,
  user,
  navSections = [],
  activeTab,
  onSelectTab,
  onLogout,
  onNavigate,
  onRefresh,
  unreadCount = 0,
  onBellClick,
  onHelpClick,
  searchQuery = '',
  onSearchChange,
  searchPlaceholder = 'Search bookings, users, or jump to tab...',
  breadcrumbTitle = 'Overview',
  welcomeTitle,
  welcomeSubtitle,
  primaryAction = null,
  children
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const searchInputRef = useRef(null);
  const profileRef = useRef(null);

  const allItems = navSections.flatMap((sec) => sec.items || []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setProfileMenuOpen(false);
        setSearchFocused(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const todayFormatted = new Date().toLocaleDateString('en-PK', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  const matchingTabs = searchQuery.trim()
    ? allItems.filter((item) =>
        item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : [];

  const renderSidebarBody = (isCompact) => (
    <div className="flex flex-col h-full bg-white select-none">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#e6eae8] shrink-0">
        <button
          type="button"
          onClick={() => onSelectTab(allItems[0]?.id || 'overview')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-[#185c37] text-white flex items-center justify-center font-extrabold text-base shrink-0 shadow-2xs font-heading">
            S
          </div>
          {!isCompact && (
            <div className="text-left min-w-0">
              <div className="text-[15px] font-extrabold tracking-tight text-slate-900 leading-none font-heading">
                Sahulat
              </div>
              <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-1 truncate">
                {roleLabel}
              </div>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[#EAECEF] text-slate-500 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
        >
          {isCompact ? (
            <ChevronsRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronsLeft className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav aria-label={`${roleLabel} navigation`} className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navSections.map((section) => (
          <div key={section.title}>
            {!isCompact && (
              <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                {section.title}
              </div>
            )}
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                const isDanger = item.variant === 'danger';
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`nav-tab-${item.id}`}
                    title={isCompact ? item.label : undefined}
                    onClick={() => {
                      if (item.onClick) {
                        item.onClick();
                      } else {
                        onSelectTab(item.id);
                      }
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center ${
                      isCompact ? 'justify-center px-2' : 'justify-between px-3'
                    } py-2.5 rounded-xl text-[13px] transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#e9f4ee] text-[#185c37] font-semibold'
                        : isDanger
                          ? 'text-rose-700 hover:bg-rose-50 font-medium'
                          : 'text-slate-600 hover:bg-[#f4f6f5] hover:text-slate-900 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive
                            ? 'text-[#185c37]'
                            : isDanger
                              ? 'text-rose-600'
                              : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </span>

                    {!isCompact && item.badge > 0 && (
                      <span
                        className={`ml-2 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                          isActive
                            ? 'bg-[#185c37] text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Public Link & Logout */}
      <div className="p-3 border-t border-[#EAECEF] space-y-1 shrink-0">
        {onNavigate && (
          <button
            type="button"
            title={isCompact ? 'Public Marketplace' : undefined}
            onClick={() => onNavigate('/')}
            className={`w-full flex items-center ${
              isCompact ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-[#F6F7F9] hover:text-slate-900 cursor-pointer`}
          >
            <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Public Marketplace</span>}
          </button>
        )}
        <button
          type="button"
          id="btn-sidebar-logout"
          title={isCompact ? 'Log out' : undefined}
          onClick={onLogout}
          className={`w-full flex items-center ${
            isCompact ? 'justify-center px-2' : 'gap-2.5 px-3'
          } py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer`}
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          {!isCompact && <span>Log out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f6f5] text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[#e6eae8] bg-white sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[74px]' : 'w-[248px]'
        }`}
      >
        {renderSidebarBody(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="w-[264px] h-full border-r border-[#EAECEF] bg-white shadow-xl">
            {renderSidebarBody(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Bar */}
        <header className="h-16 bg-white border-b border-[#EAECEF] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 min-w-0 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl border border-[#EAECEF] text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label="Workspace search"
                className="w-full pl-9 pr-14 py-2 rounded-xl bg-[#F6F7F9] border border-[#EAECEF] text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-hidden focus:border-[#0B6E4F]"
              />
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white border border-[#EAECEF] text-[10px] font-semibold text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2">
                ⌘K
              </kbd>

              {searchFocused && matchingTabs.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-xl border border-[#EAECEF] shadow-lg py-1.5 z-40">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Jump to section
                  </div>
                  {matchingTabs.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={() => {
                        onSelectTab(item.id);
                        if (onSearchChange) onSearchChange('');
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-[#EBF7F0] hover:text-[#0B6E4F] flex items-center justify-between cursor-pointer"
                    >
                      <span>{item.label}</span>
                      <span className="text-[10px] text-slate-400">Open</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="hidden xl:flex items-center gap-2 text-xs text-slate-400 pl-2">
              <span>{roleLabel}</span>
              <span>/</span>
              <span className="font-semibold text-slate-700">{breadcrumbTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className="hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e6eae8] bg-white hover:bg-[#f4f6f5] text-xs font-medium text-slate-700 cursor-pointer"
            >
              <span>Settings</span>
              <Settings className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            </button>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                title="Refresh workspace data"
                aria-label="Refresh workspace data"
                className="w-9 h-9 rounded-xl border border-[#e6eae8] bg-white hover:bg-[#f4f6f5] text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            {onHelpClick && (
              <button
                type="button"
                onClick={onHelpClick}
                title="Help & Support"
                aria-label="Help and support"
                className="hidden sm:flex w-9 h-9 rounded-xl border border-[#e6eae8] bg-white hover:bg-[#f4f6f5] text-slate-600 items-center justify-center cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              id="btn-workspace-notifications"
              onClick={onBellClick}
              aria-label="Open notifications"
              className="relative w-9 h-9 rounded-xl border border-[#e6eae8] bg-white hover:bg-[#f4f6f5] text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#185c37] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-xl border border-[#e6eae8] bg-white hover:bg-[#f4f6f5] cursor-pointer"
              >
                {user?.avatarUrl ? (
                  <img
                    src={resolveApiUrl(user.avatarUrl)}
                    alt={user?.name || 'User avatar'}
                    className="w-7 h-7 rounded-lg object-cover border border-[#e6eae8]"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-[#185c37] text-white text-[11px] font-bold flex items-center justify-center">
                    {getInitials(user?.name)}
                  </div>
                )}
                <div className="hidden md:block text-left">
                  <div className="text-xs font-bold text-slate-900 leading-tight max-w-[130px] truncate">
                    {user?.name || user?.email}
                  </div>
                  <div className="text-[10px] text-slate-500 leading-tight">
                    {user?.role}
                    {user?.role === 'Provider' && user?.verificationStage
                      ? ` · ${user.verificationStage}`
                      : ''}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-[#EAECEF] shadow-xl py-1.5 z-50 text-xs">
                  <div className="px-3.5 py-2 border-b border-[#EAECEF]">
                    <div className="font-bold text-slate-900 truncate">{user?.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{user?.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSelectTab('settings');
                    }}
                    className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-[#F6F7F9] flex items-center gap-2 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>Account Settings</span>
                  </button>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onNavigate('/');
                      }}
                      className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-[#F6F7F9] flex items-center gap-2 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      <span>View Public Website</span>
                    </button>
                  )}
                  <div className="my-1 border-t border-[#EAECEF]" />
                  <button
                    type="button"
                    id="btn-portal-logout"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full px-3.5 py-2 text-left font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto space-y-6">
          {(welcomeTitle || primaryAction) && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {welcomeTitle}
                </h1>
                {welcomeSubtitle && (
                  <p className="text-xs sm:text-[13px] text-slate-500 mt-1">{welcomeSubtitle}</p>
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="hidden sm:inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-[#EAECEF] text-xs font-medium text-slate-600 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span>{todayFormatted}</span>
                </div>
                {primaryAction}
              </div>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
};
