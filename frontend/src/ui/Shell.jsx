import React, { useState, useEffect, useRef } from 'react';
import { Bell, Menu, X, LogOut, RefreshCw, ExternalLink, ChevronDown, Search } from 'lucide-react';
import { Avatar, cx, LiveBadge } from './primitives';
import './ui.css';

/**
 * Shell for every dashboard.
 *
 * nav: [{ group: 'Work', items: [{ id, label, icon, badge }] }]
 * Props: brandSub, nav, active, onSelect, user, userSub, onLogout, onNavigate,
 *        title, subtitle, actions, unread, onBell, onRefresh, refreshing, updatedAt,
 *        search, onSearch, searchPlaceholder, children
 */
export function Shell({
  brandSub = '',
  nav = [],
  active,
  onSelect,
  user,
  userSub,
  onLogout,
  onNavigate,
  unread = 0,
  onBell,
  onRefresh,
  refreshing = false,
  updatedAt,
  search,
  onSearch,
  searchPlaceholder = 'Search',
  children
}) {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef(null);
  const items = nav.flatMap((g) => g.items);
  const current = items.find((i) => i.id === active);

  useEffect(() => {
    const close = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenu(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (id) => {
    onSelect?.(id);
    setOpen(false);
    window.scrollTo({ top: 0 });
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-deep text-[#c9dcd8]">
      <div className="flex items-center gap-3 px-5 pb-4 pt-5">
        <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-sun font-display text-base font-bold text-deep">S</span>
        <div className="leading-tight">
          <div className="font-display text-[15px] font-semibold text-white">Sahulat</div>
          <div className="text-xs text-[#8fb1ab]">{brandSub}</div>
        </div>
      </div>
      <nav className="ui-scroll flex-1 overflow-y-auto px-3 pb-4" aria-label="Dashboard">
        {nav.map((g) => (
          <div key={g.group} className="mt-4 first:mt-1">
            <div className="px-3 pb-1.5 text-xs font-semibold text-[#6f9690]">{g.group}</div>
            {g.items.map((it) => {
              const on = it.id === active;
              return (
                <button
                  key={it.id}
                  onClick={() => pick(it.id)}
                  aria-current={on ? 'page' : undefined}
                  className={cx(
                    'relative mb-0.5 flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left text-[14px] font-medium transition-colors',
                    on ? 'bg-deep-2 text-white' : 'hover:bg-deep-2/70 hover:text-white'
                  )}
                >
                  {on && <span className="absolute -left-3 top-2 bottom-2 w-1 rounded-r bg-sun" />}
                  <it.icon size={18} className={on ? 'text-sun' : 'text-[#7fa8a1]'} />
                  <span className="flex-1 truncate">{it.label}</span>
                  {it.badge ? (
                    <span className="rounded-full bg-sun px-1.5 text-[11px] font-bold leading-[18px] text-deep">{it.badge}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-deep-3/60 p-3">
        <button onClick={() => onNavigate?.('/')} className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-[14px] hover:bg-deep-2/70 hover:text-white">
          <ExternalLink size={17} className="text-[#7fa8a1]" /> Public site
        </button>
        <button onClick={onLogout} className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-[14px] hover:bg-deep-2/70 hover:text-white">
          <LogOut size={17} className="text-[#7fa8a1]" /> Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="ui-root min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="absolute inset-0 bg-deep/60" onMouseDown={() => setOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-[268px] shadow-2xl">{sidebar}</div>
        </div>
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="grid h-9 w-9 place-items-center rounded-lg text-ink hover:bg-line-soft lg:hidden"><Menu size={20} /></button>
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-[15px] font-semibold">{current?.label || 'Dashboard'}</div>
          </div>
          {onSearch && (
            <div className="relative hidden w-[280px] md:block">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input value={search || ''} onChange={(e) => onSearch(e.target.value)} placeholder={searchPlaceholder} className="h-9 w-full rounded-[10px] border border-line bg-panel pl-9 pr-3 text-sm placeholder:text-faint" />
            </div>
          )}
          <div className="hidden sm:block"><LiveBadge at={updatedAt} /></div>
          {onRefresh && (
            <button onClick={onRefresh} aria-label="Refresh" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-line-soft">
              <RefreshCw size={17} className={refreshing ? 'animate-spin' : ''} />
            </button>
          )}
          <button onClick={onBell} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} className="relative grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-line-soft">
            <Bell size={18} />
            {unread > 0 && <span className="absolute right-0.5 top-0.5 min-w-[17px] rounded-full bg-sun px-1 text-center text-[10px] font-bold leading-[17px] text-deep">{unread > 99 ? '99+' : unread}</span>}
          </button>
          <div ref={menuRef} className="relative">
            <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2 rounded-[10px] p-1 pr-2 hover:bg-line-soft" aria-haspopup="menu" aria-expanded={menu}>
              <Avatar name={user?.name} src={user?.avatarUrl} size={32} />
              <span className="hidden text-left leading-tight sm:block">
                <span className="block max-w-[140px] truncate text-[13px] font-semibold">{user?.name}</span>
                <span className="block text-[11px] text-muted">{userSub || user?.role}</span>
              </span>
              <ChevronDown size={15} className="text-faint" />
            </button>
            {menu && (
              <div role="menu" className="ui-sheet absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-line bg-panel py-1 text-sm shadow-lg">
                <div className="border-b border-line-soft px-4 py-2.5">
                  <div className="truncate font-semibold">{user?.name}</div>
                  <div className="truncate text-xs text-muted">{user?.email}</div>
                </div>
                {items.some((i) => i.id === 'profile') && (
                  <button role="menuitem" onClick={() => { setMenu(false); pick('profile'); }} className="block w-full px-4 py-2 text-left hover:bg-canvas">My profile</button>
                )}
                <button role="menuitem" onClick={onLogout} className="block w-full px-4 py-2 text-left text-rose hover:bg-rose-50">Log out</button>
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
