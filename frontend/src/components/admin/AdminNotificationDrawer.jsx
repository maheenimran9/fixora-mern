import React from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';

export const AdminNotificationDrawer = ({
  isOpen,
  onClose,
  notifications = [],
  onMarkRead,
  onMarkAllRead
}) => {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-stone-950/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Admin notification center"
        className="w-full max-w-md bg-white h-full border-l border-stone-200 flex flex-col shadow-xl"
      >
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-800" aria-hidden="true" />
            <h2 className="text-sm font-bold text-stone-900">
              Admin Notification Center
            </h2>
            {unreadCount > 0 && (
              <span className="text-xs font-bold text-emerald-800 tabular-nums">
                ({unreadCount} unread)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                id="btn-admin-mark-all-read"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-stone-100">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-xs text-stone-500">
              No marketplace alerts yet. New provider applications, bookings, and completions appear here in real time.
            </div>
          ) : (
            notifications.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (!item.isRead) onMarkRead(item.id);
                }}
                className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                  item.isRead ? 'bg-white hover:bg-stone-50' : 'bg-emerald-50/40 hover:bg-emerald-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs font-bold text-stone-900">{item.title}</div>
                  {!item.isRead && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 shrink-0">
                      New
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                  {item.message}
                </p>
                <div className="text-[11px] text-stone-400 mt-1.5 tabular-nums">
                  {new Date(item.createdAt).toLocaleString()}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
