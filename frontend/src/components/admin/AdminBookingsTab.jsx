import React, { useState, useEffect, useCallback } from 'react';
import { Search, CalendarCheck2, Eye, X, ArrowRight, Ban, QrCode } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { QrReceiptModal } from '../qr/QrReceiptModal';

const BOOKING_STATUSES = [
  'All',
  'Requested',
  'Accepted',
  'On the way',
  'In Progress',
  'Completed',
  'Rejected',
  'Cancelled'
];

const NEXT_VALID_STATUS = {
  Requested: 'Accepted',
  Accepted: 'On the way',
  'On the way': 'In Progress',
  'In Progress': 'Completed'
};

export const AdminBookingsTab = ({ onDataChanged, onNavigate }) => {
  const [bookings, setBookings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [detailData, setDetailData] = useState(null); // { booking, transaction }
  const [qrBookingId, setQrBookingId] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    try {
      const [res, catRes] = await Promise.all([
        adminService.listBookings({
          search: search.trim(),
          status: statusFilter,
          category: categoryFilter,
          city: cityFilter.trim(),
          page,
          limit: 12
        }),
        adminService.listCategories().catch(() => [])
      ]);
      setBookings(res.bookings || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
      setCategories(catRes);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load marketplace bookings.' });
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, categoryFilter, cityFilter, page]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const openDetail = async (bookingId) => {
    setShowCancelForm(false);
    setCancelReason('');
    try {
      const data = await adminService.getBookingDetail(bookingId);
      setDetailData(data);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load booking details.' });
    }
  };

  const handleAdvanceStatus = async (booking, nextStatus) => {
    setIsMutating(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.updateBookingStatus(booking.id, nextStatus);
      setFeedback({ type: 'success', text: res.message });
      await openDetail(booking.id);
      await loadBookings();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not advance booking status.' });
    } finally {
      setIsMutating(false);
    }
  };

  const handleAdminCancel = async (e) => {
    e.preventDefault();
    if (!detailData?.booking) return;
    setIsMutating(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.cancelBooking(
        detailData.booking.id,
        cancelReason.trim() || 'Cancelled by Sahulat Admin.'
      );
      setFeedback({ type: 'success', text: res.message });
      setShowCancelForm(false);
      await openDetail(detailData.booking.id);
      await loadBookings();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not cancel booking.' });
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <CalendarCheck2 className="w-4 h-4 text-emerald-800" aria-hidden="true" />
              <span>Marketplace Bookings Manager</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
              {total} booking{total === 1 ? '' : 's'} matching current filters
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-5">
          <div className="sm:col-span-4 relative">
            <Search
              className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="admin-bookings-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search SH-2026-..., customer, provider..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 focus:outline-hidden focus:border-stone-900"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs font-medium text-stone-900 bg-white focus:outline-hidden focus:border-stone-900"
            >
              {BOOKING_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st === 'All' ? 'All Statuses' : st}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs font-medium text-stone-900 bg-white focus:outline-hidden focus:border-stone-900"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <input
              type="text"
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                setPage(1);
              }}
              placeholder="City / Area"
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 bg-white focus:outline-hidden focus:border-stone-900"
            />
          </div>
        </div>

        {feedback.text && (
          <div
            role="status"
            className={`mb-4 p-3 rounded-lg border text-xs font-medium ${
              feedback.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-xs text-stone-500">Loading bookings...</div>
        ) : bookings.length === 0 ? (
          <div className="py-12 text-center rounded-lg bg-[#faf9f6] border border-stone-200/80 text-xs text-stone-600">
            No bookings match your search criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 font-semibold">
                  <th className="py-2.5 pr-3">Tracking ID &amp; Service</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Provider</th>
                  <th className="py-2.5 px-3">Schedule &amp; City</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-stone-50/70">
                    <td className="py-3 pr-3">
                      <div className="font-mono font-bold text-emerald-800">{b.trackingId}</div>
                      <div className="font-semibold text-stone-900">{b.serviceTitle}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-stone-900">{b.customerName}</div>
                      <div className="text-[11px] text-stone-500">{b.customerEmail}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-stone-900">
                        {b.providerBusinessName || b.providerName}
                      </div>
                      <div className="text-[11px] text-stone-500">{b.serviceCategory}</div>
                    </td>
                    <td className="py-3 px-3 tabular-nums">
                      <div className="text-stone-800">{b.scheduledDate}</div>
                      <div className="text-[11px] text-stone-500">
                        {b.area ? `${b.area}, ` : ''}
                        {b.city || 'Pakistan'}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-bold text-stone-900 tabular-nums whitespace-nowrap">
                      PKR {Number(b.estimatedPrice || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          b.status === 'Completed'
                            ? 'text-emerald-800'
                            : b.status === 'Cancelled' || b.status === 'Rejected'
                              ? 'text-rose-700'
                              : 'text-amber-800'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQrBookingId(b.id)}
                          title="Open QR Receipt"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#CBEAD8] bg-[#EBF7F0] hover:bg-[#DCF2E5] font-semibold text-[#0B6E4F] cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>QR</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openDetail(b.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 bg-white hover:bg-stone-100 font-semibold text-stone-700 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Inspect</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 pt-4 border-t border-stone-200 flex items-center justify-between text-xs text-stone-600 tabular-nums">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-md border border-stone-300 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-md border border-stone-300 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Full Booking Detail, History & Lifecycle Actions Modal */}
      {detailData?.booking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/55"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailData(null);
          }}
        >
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col border border-stone-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-mono font-bold text-emerald-800">
                  {detailData.booking.trackingId}
                </div>
                <h3 className="text-base font-bold text-stone-900">
                  {detailData.booking.serviceTitle} — {detailData.booking.status}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailData(null)}
                className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#faf9f6] p-4 rounded-lg border border-stone-200/80">
                <div>
                  <span className="text-stone-500">Customer:</span>{' '}
                  <strong className="text-stone-900">{detailData.booking.customerName}</strong> (
                  {detailData.booking.customerPhone || detailData.booking.customerEmail})
                </div>
                <div>
                  <span className="text-stone-500">Provider:</span>{' '}
                  <strong className="text-stone-900">
                    {detailData.booking.providerBusinessName || detailData.booking.providerName}
                  </strong>
                </div>
                <div>
                  <span className="text-stone-500">Schedule:</span>{' '}
                  <strong className="text-stone-900 tabular-nums">
                    {detailData.booking.scheduledDate} · {detailData.booking.scheduledTime}
                  </strong>
                </div>
                <div>
                  <span className="text-stone-500">Simulated Estimate:</span>{' '}
                  <strong className="text-emerald-800 tabular-nums">
                    PKR {Number(detailData.booking.estimatedPrice || 0).toLocaleString()}
                  </strong>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-stone-500">Address:</span>{' '}
                  <strong className="text-stone-900">{detailData.booking.address}</strong>
                </div>
                {detailData.booking.description && (
                  <div className="sm:col-span-2">
                    <span className="text-stone-500">Notes:</span> {detailData.booking.description}
                  </div>
                )}
              </div>

              {detailData.transaction && (
                <div className="p-4 rounded-lg bg-emerald-50/60 border border-emerald-200 space-y-1 tabular-nums">
                  <div className="font-bold text-emerald-950">
                    Simulated Wallet Settlement Receipt ({detailData.transaction.receiptNumber})
                  </div>
                  <div className="text-emerald-900">
                    Transaction {detailData.transaction.transactionId} · Gross PKR{' '}
                    {Number(detailData.transaction.amount).toLocaleString()} (Platform Fee PKR{' '}
                    {Number(detailData.transaction.platformFee).toLocaleString()} · Provider Earning
                    PKR {Number(detailData.transaction.providerEarning).toLocaleString()})
                  </div>
                </div>
              )}

              <div>
                <div className="font-bold text-stone-900 mb-2">
                  Immutable Status History Timeline
                </div>
                <div className="border border-stone-200 rounded-lg divide-y divide-stone-100">
                  {(detailData.booking.statusHistory || []).map((entry, idx) => (
                    <div key={idx} className="p-3 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-stone-900">
                          {entry.status}{' '}
                          <span className="text-stone-500 font-normal">
                            by {entry.changedByRole}
                          </span>
                        </div>
                        {entry.note && <div className="text-stone-600 mt-0.5">{entry.note}</div>}
                      </div>
                      <span className="text-[11px] text-stone-500 tabular-nums shrink-0">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {showCancelForm && (
                <form
                  onSubmit={handleAdminCancel}
                  className="p-4 rounded-lg bg-rose-50 border border-rose-200 space-y-3"
                >
                  <label className="block font-bold text-rose-900">
                    Cancel Booking Reason
                  </label>
                  <input
                    type="text"
                    required
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason for Admin cancellation..."
                    className="w-full px-3 py-2 rounded-lg border border-rose-300 bg-white text-xs text-stone-900 focus:outline-hidden"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={isMutating}
                      className="px-3.5 py-1.5 rounded-md bg-rose-700 hover:bg-rose-800 text-white font-bold cursor-pointer"
                    >
                      Confirm Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCancelForm(false)}
                      className="px-3 py-1.5 rounded-md text-stone-600 font-semibold cursor-pointer"
                    >
                      Keep Active
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="px-6 py-4 border-t border-stone-200 bg-[#faf9f6] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setQrBookingId(detailData.booking.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBEAD8] bg-[#EBF7F0] hover:bg-[#DCF2E5] text-[#0B6E4F] text-xs font-bold cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                <span>QR Receipt</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {NEXT_VALID_STATUS[detailData.booking.status] && (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() =>
                      handleAdvanceStatus(
                        detailData.booking,
                        NEXT_VALID_STATUS[detailData.booking.status]
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                  >
                    <span>Advance to {NEXT_VALID_STATUS[detailData.booking.status]}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                {['Requested', 'Accepted', 'On the way', 'In Progress'].includes(
                  detailData.booking.status
                ) && (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => setShowCancelForm((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cancel Booking</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <QrReceiptModal
        isOpen={Boolean(qrBookingId)}
        bookingId={qrBookingId}
        onClose={() => setQrBookingId(null)}
        onNavigate={onNavigate}
        isAdmin
      />
    </div>
  );
};
