import React, { useState, useEffect, useCallback } from 'react';
import { QrCode, Search, Eye, Download, RefreshCw, ShieldAlert, ExternalLink } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { bookingService } from '../../services/bookingService';
import { QrReceiptModal } from '../qr/QrReceiptModal';

export const AdminQrReceiptsTab = ({ onNavigate }) => {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [modalItem, setModalItem] = useState(null);

  const loadReceipts = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await adminService.listReceipts({
        search: search.trim(),
        status: statusFilter,
        page,
        limit: 12
      });
      setItems(res.receipts || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load QR receipts.' });
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    loadReceipts();
  }, [loadReceipts]);

  const handleQuickRegenerate = async (bookingId) => {
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.regenerateReceipt(bookingId);
      setFeedback({
        type: 'success',
        text: `Regenerated QR tracking token for ${res.booking?.trackingId}. Previous QR links are now invalidated.`
      });
      await loadReceipts();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to regenerate QR receipt.' });
    }
  };

  const handleQuickRevoke = async (bookingId, trackingId) => {
    setFeedback({ type: '', text: '' });
    try {
      await adminService.revokeReceipt(bookingId, 'Revoked by Admin from QR Receipt Console');
      setFeedback({
        type: 'success',
        text: `Revoked public QR tracking link for ${trackingId}.`
      });
      await loadReceipts();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to revoke QR receipt.' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
              <span>Booking QR Receipts &amp; Tracking Passes</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {total} QR receipt{total === 1 ? '' : 's'} generated (1:1 unique token per booking)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-5">
          <div className="sm:col-span-8 relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search SH-2026-..., QR-SH-..., customer, provider..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EAECEF] bg-[#F6F7F9] focus:bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#EAECEF] bg-white text-xs font-medium text-slate-900 focus:outline-hidden focus:border-[#0B6E4F]"
            >
              <option value="All">All Token States</option>
              <option value="Active">Active QR Passes</option>
              <option value="Revoked">Revoked Passes</option>
            </select>
          </div>
        </div>

        {feedback.text && (
          <div
            role="status"
            className={`mb-4 p-3 rounded-xl border text-xs font-medium ${
              feedback.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-[#EBF7F0] border-[#CBEAD8] text-[#0B6E4F]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading QR receipts...</div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center rounded-xl bg-[#F6F7F9] border border-[#EAECEF] text-xs text-slate-600">
            No booking QR receipts match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EAECEF] text-slate-500 font-semibold">
                  <th className="py-2.5 pr-3">QR</th>
                  <th className="py-2.5 px-3">Receipt &amp; Booking</th>
                  <th className="py-2.5 px-3">Service &amp; Provider</th>
                  <th className="py-2.5 px-3">Booking Status</th>
                  <th className="py-2.5 px-3">Token State</th>
                  <th className="py-2.5 pl-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const { receipt, booking, qrDataUrl } = item;
                  const isRevoked = receipt.status === 'Revoked';
                  return (
                    <tr key={receipt.id} className="hover:bg-[#F6F7F9]/60">
                      <td className="py-3 pr-3">
                        <div className="w-11 h-11 rounded-lg border border-[#EAECEF] bg-white p-1 flex items-center justify-center">
                          {qrDataUrl && (
                            <img
                              src={qrDataUrl}
                              alt={`QR ${booking.trackingId}`}
                              className={`w-full h-full ${isRevoked ? 'opacity-25 grayscale' : ''}`}
                            />
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-slate-900">{receipt.receiptNumber}</div>
                        <div className="font-mono text-[11px] font-semibold text-[#0B6E4F]">
                          {booking.trackingId}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">{booking.serviceTitle}</div>
                        <div className="text-[11px] text-slate-500">
                          {booking.providerBusinessName || booking.providerName}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700">{booking.status}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            isRevoked
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-[#EBF7F0] text-[#0B6E4F]'
                          }`}
                        >
                          {receipt.status}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setModalItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Receipt</span>
                          </button>

                          {!isRevoked && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  bookingService.downloadBookingReceipt(booking.id, 'svg')
                                }
                                title="Download SVG receipt"
                                className="p-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              {onNavigate && (
                                <button
                                  type="button"
                                  onClick={() => onNavigate(`/track/${receipt.publicToken}`)}
                                  title="Open public tracking page"
                                  className="p-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-[#EBF7F0] text-[#0B6E4F] cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => handleQuickRegenerate(booking.id)}
                            title="Regenerate QR token"
                            className="p-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          {!isRevoked && (
                            <button
                              type="button"
                              onClick={() => handleQuickRevoke(booking.id, booking.trackingId)}
                              title="Revoke QR token"
                              className="p-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 cursor-pointer"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 pt-4 border-t border-[#EAECEF] flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-[#EAECEF] disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-[#EAECEF] disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <QrReceiptModal
        isOpen={Boolean(modalItem)}
        bookingId={modalItem?.booking?.id}
        initialData={modalItem}
        onClose={() => setModalItem(null)}
        onNavigate={onNavigate}
        isAdmin
        onReceiptUpdated={loadReceipts}
      />
    </div>
  );
};
