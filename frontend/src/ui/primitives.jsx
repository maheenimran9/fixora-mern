import React, { useEffect, useState, useCallback, createContext, useContext } from 'react';
import { X, Inbox, Loader2, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { resolveApiUrl } from '../services/api';

export const cx = (...a) => a.filter(Boolean).join(' ');

export const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;

export const fmtDate = (v, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!v) return '-';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleDateString('en-GB', opts);
};
export const fmtDateTime = (v) => {
  if (!v) return '-';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};
export const timeAgo = (v) => {
  const t = new Date(v).getTime();
  if (!t) return '';
  const s = Math.max(1, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return fmtDate(v, { day: 'numeric', month: 'short' });
};

/* ------------------------------ status ------------------------------ */
export const STATUS_FLOW = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'];
const TONES = {
  Requested: 'requested',
  Accepted: 'accepted',
  'On the way': 'onway',
  'In Progress': 'progress',
  Completed: 'done',
  Cancelled: 'cancelled',
  Rejected: 'cancelled',
  Paid: 'done',
  Unpaid: 'requested',
  Pending: 'requested',
  Approved: 'done',
  Verified: 'done',
  Active: 'done',
  Suspended: 'cancelled'
};
export const toneFor = (s) => TONES[s] || 'neutral';

export function Pill({ status, children }) {
  return (
    <span className="ui-pill" data-tone={toneFor(status)}>
      {children || status}
    </span>
  );
}

/* ------------------------------ layout ------------------------------ */
export function Panel({ title, subtitle, action, children, className = '', flush = false, id }) {
  return (
    <section id={id} className={cx('min-w-0 rounded-[14px] border border-line bg-panel', className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={flush ? '' : 'px-5 pb-5'}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-[26px] font-semibold leading-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1 max-w-[62ch] text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* One connected ribbon of numbers instead of four separate cards. */
export function StatRibbon({ items }) {
  return (
    <div className="grid overflow-hidden rounded-[14px] border border-line bg-panel sm:grid-cols-2 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))]" style={{ '--cols': items.length }}>
      {items.map((it, i) => (
        <div key={it.label} className={cx('relative px-5 py-4', i > 0 && 'border-t border-line-soft sm:border-t-0 lg:border-l', i === 1 && 'sm:border-l lg:border-l')}>
          <div className="flex items-center justify-between gap-2 text-[13px] text-muted">
            <span>{it.label}</span>
            {it.icon && <it.icon size={16} className="text-faint" />}
          </div>
          <div className={cx('mt-1.5 font-display text-[28px] font-semibold leading-none', it.tone === 'warn' ? 'text-sun-600' : it.tone === 'good' ? 'text-brand' : 'text-ink')}>
            {it.value}
          </div>
          {it.hint && <div className="mt-1.5 text-xs text-faint">{it.hint}</div>}
        </div>
      ))}
    </div>
  );
}

export function Empty({ title = 'Nothing here yet', hint, action, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-canvas text-faint"><Icon size={20} /></span>
      <p className="font-display text-sm font-semibold text-ink">{title}</p>
      {hint && <p className="max-w-[44ch] text-[13px] text-muted">{hint}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={cx('animate-pulse rounded-lg bg-line-soft', className)} />;
}

export function Spinner({ size = 16 }) {
  return <Loader2 size={size} className="animate-spin" />;
}

/* ------------------------------ controls ------------------------------ */
const BTN = {
  primary: 'bg-brand text-white hover:bg-brand-700',
  accent: 'bg-sun text-ink hover:bg-[#e6a512]',
  dark: 'bg-deep text-white hover:bg-deep-2',
  ghost: 'bg-panel text-ink border border-line hover:bg-canvas',
  danger: 'bg-rose-50 text-rose border border-[#f0c4cf] hover:bg-[#f8d9e1]',
  quiet: 'text-muted hover:bg-canvas hover:text-ink'
};
export function Btn({ variant = 'ghost', size = 'md', icon: Icon, loading, className = '', children, ...rest }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55',
        size === 'sm' ? 'h-8 px-3 text-[13px]' : size === 'lg' ? 'h-11 px-5 text-sm' : 'h-9 px-4 text-sm',
        BTN[variant],
        className
      )}
    >
      {loading ? <Spinner size={15} /> : Icon ? <Icon size={size === 'sm' ? 14 : 16} /> : null}
      {children}
    </button>
  );
}

export function Field({ label, hint, error, children }) {
  return (
    <label className="block text-sm">
      {label && <span className="mb-1.5 block font-semibold text-ink">{label}</span>}
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-semibold text-rose">{error}</span>}
    </label>
  );
}
const INPUT = 'h-10 w-full rounded-[10px] border border-line bg-panel px-3 text-sm text-ink placeholder:text-faint focus:border-brand';
export const Input = React.forwardRef(function Input({ className = '', ...p }, ref) {
  return <input ref={ref} {...p} className={cx(INPUT, className)} />;
});
export function Select({ className = '', children, ...p }) {
  return <select {...p} className={cx(INPUT, 'pr-8', className)}>{children}</select>;
}
export function Textarea({ className = '', ...p }) {
  return <textarea {...p} className={cx(INPUT, 'h-auto min-h-[88px] py-2', className)} />;
}

export function Tabs({ value, onChange, options }) {
  return (
    <div role="tablist" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-[11px] bg-line-soft p-1 ui-scroll">
      {options.map((o) => {
        const id = typeof o === 'string' ? o : o.id;
        const label = typeof o === 'string' ? o : o.label;
        const count = typeof o === 'string' ? null : o.count;
        const on = value === id;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(id)}
            className={cx('whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition-colors', on ? 'bg-panel text-ink shadow-[0_1px_2px_rgba(15,31,30,.12)]' : 'text-muted hover:text-ink')}
          >
            {label}
            {count != null && <span className={cx('ml-1.5 text-xs', on ? 'text-brand' : 'text-faint')}>{count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------ table ------------------------------ */
export function DataTable({ columns, rows, rowKey = (r) => r.id, onRowClick, empty, dense = false, minWidth = 640 }) {
  if (!rows || rows.length === 0) return empty || <Empty />;
  return (
    <div className="ui-scroll overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-y border-line-soft bg-canvas/60 text-[12px] font-semibold text-muted">
            {columns.map((c) => (
              <th key={c.key} className={cx('px-5 py-2.5 font-semibold', c.align === 'right' && 'text-right', c.className)}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={rowKey(r)}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              className={cx('border-b border-line-soft last:border-0', onRowClick && 'cursor-pointer hover:bg-canvas/70')}
            >
              {columns.map((c) => (
                <td key={c.key} className={cx('px-5', dense ? 'py-2' : 'py-3', c.align === 'right' && 'text-right', c.cellClass)}>
                  {c.render ? c.render(r) : r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-line-soft px-5 py-3 text-sm text-muted">
      <span>Page {page} of {pages}</span>
      <div className="flex gap-2">
        <Btn size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Btn>
        <Btn size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</Btn>
      </div>
    </div>
  );
}

/* ------------------------------ overlays ------------------------------ */
export function Modal({ open, onClose, title, subtitle, children, footer, width = 560 }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="ui-root fixed inset-0 z-[80] grid place-items-end bg-deep/55 p-0 sm:place-items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="ui-sheet flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[18px] bg-panel sm:rounded-[16px]" style={{ maxWidth: width }}>
        <header className="flex items-start justify-between gap-3 border-b border-line-soft px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas"><X size={18} /></button>
        </header>
        <div className="ui-scroll overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line-soft bg-canvas/50 px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="ui-root fixed inset-0 z-[80] bg-deep/45" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[420px] flex-col bg-panel shadow-2xl">
        <header className="flex items-center justify-between border-b border-line-soft px-5 py-4">
          <h2 className="font-display text-base font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas"><X size={18} /></button>
        </header>
        <div className="ui-scroll flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>
  );
}

/* ------------------------------ toast ------------------------------ */
const ToastCtx = createContext(null);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l, { id, message, type }]);
    setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="ui-root pointer-events-none fixed bottom-4 right-4 z-[120] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2 !bg-transparent" aria-live="polite">
        {items.map((t) => {
          const I = t.type === 'error' ? AlertTriangle : t.type === 'info' ? Info : CheckCircle2;
          return (
            <div key={t.id} className={cx('ui-sheet pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-panel px-4 py-3 text-sm shadow-lg', t.type === 'error' ? 'border-[#f0c4cf]' : 'border-line')}>
              <I size={18} className={cx('mt-0.5 shrink-0', t.type === 'error' ? 'text-rose' : t.type === 'info' ? 'text-sky' : 'text-brand')} />
              <span>{t.message}</span>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx) || (() => {});

/* ------------------------------ avatar ------------------------------ */
export function Avatar({ name = '', src = '', size = 36, className = '' }) {
  const initials = String(name).trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'S';
  const url = src ? resolveApiUrl(src) : '';
  return url ? (
    <img src={url} alt="" width={size} height={size} className={cx('rounded-full object-cover', className)} style={{ width: size, height: size }} />
  ) : (
    <span className={cx('grid shrink-0 place-items-center rounded-full bg-brand-50 font-display font-semibold text-brand-700', className)} style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials}</span>
  );
}

/* ------------------------------ route rail ------------------------------ */
export function RouteRail({ status, stamps = {} }) {
  const cancelled = status === 'Cancelled' || status === 'Rejected';
  const idx = STATUS_FLOW.indexOf(status);
  return (
    <div className="ui-rail" style={{ '--n': STATUS_FLOW.length }}>
      {STATUS_FLOW.map((s, i) => {
        const state = cancelled ? (i === 0 ? 'cancelled' : 'idle') : i < idx || status === 'Completed' ? 'done' : i === idx ? 'now' : 'idle';
        return (
          <div key={s} className="ui-rail-step" data-state={state}>
            <div>{s}</div>
            {stamps[s] && <div className="mt-0.5 text-[11px] font-normal text-faint">{stamps[s]}</div>}
          </div>
        );
      })}
    </div>
  );
}

export function LiveBadge({ at }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted" title={at ? `Updated ${timeAgo(at)}` : ''}>
      <span className="ui-live-dot h-2 w-2 rounded-full bg-brand" /> Live
    </span>
  );
}
