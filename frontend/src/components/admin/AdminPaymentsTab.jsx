import React, { useState, useEffect, useCallback } from 'react';
import { Wallet, Search, Receipt, X } from 'lucide-react';
import { adminService } from '../../services/adminService';

export const AdminPaymentsTab = () => {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const loadTransactions = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await adminService.listTransactions({
        search: search.trim(),
        status: statusFilter,
        startDate,
        endDate,
        page,
        limit: 15
      });
      setTransactions(res.transactions || []);
      setSummary(res.summary || null);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setError(err.message || 'Unable to load simulated wallet transactions.');
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, startDate, endDate, page]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  return (
    <div className="space-y-5">
      {/* Revenue KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <div className="bg-white rounded-xl border border-stone-200 p-5">
          <div className="text-xs font-semibold text-stone-500">Simulated Gross Revenue</div>
          <div className="text-2xl font-extrabold text-emerald-800 mt-1.5">
            PKR {Number(summary?.simulatedRevenue || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-1">
            {summary?.completedCount || 0} settled booking transaction(s)
          </div>
        </div>
        <div className="bg-white rounded-xl border border-stone-200 p-5">
          <div className="text-xs font-semibold text-stone-500">Platform Commission (10%)</div>
          <div className="text-2xl font-extrabold text-stone-900 mt-1.5">
            PKR {Number(summary?.platformFees || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-1">
            Auto-calculated from completed jobs
          </div>
        </div>
        <div className="bg-white rounded-xl border border-stone-200 p-5">
          <div className="text-xs font-semibold text-stone-500">Refunded / Adjusted</div>
          <div className="text-2xl font-extrabold text-stone-900 mt-1.5">
            PKR {Number(summary?.refundedAmount || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-1">
            {summary?.refundedCount || 0} refunded record(s)
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-800" aria-hidden="true" />
              <span>Simulated Wallet Transactions &amp; Receipts</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Generated idempotently whenever a booking reaches Completed status (zero double counting).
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
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search TXN-, SH-, customer, provider..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 focus:outline-hidden focus:border-stone-900"
            />
          </div>
          <div className="sm:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs font-medium text-stone-900 bg-white focus:outline-hidden focus:border-stone-900"
            >
              <option value="All">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="Pending">Pending</option>
              <option value="Refunded">Refunded</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 tabular-nums"
            />
          </div>
          <div className="sm:col-span-3">
            <input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 tabular-nums"
            />
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-xs text-stone-500">Loading ledger...</div>
        ) : transactions.length === 0 ? (
          <div className="py-12 text-center rounded-lg bg-[#faf9f6] border border-stone-200/80 text-xs text-stone-600">
            No simulated wallet transactions recorded yet. Transactions appear automatically when a booking is marked Completed.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 font-semibold">
                  <th className="py-2.5 pr-3">Transaction / Receipt</th>
                  <th className="py-2.5 px-3">Booking</th>
                  <th className="py-2.5 px-3">Customer → Provider</th>
                  <th className="py-2.5 px-3">Gross Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Paid Date</th>
                  <th className="py-2.5 pl-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-stone-50/70">
                    <td className="py-3 pr-3 font-mono">
                      <div className="font-bold text-stone-900">{t.transactionId}</div>
                      <div className="text-[11px] text-stone-500">{t.receiptNumber}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-mono font-bold text-emerald-800">{t.trackingId}</div>
                      <div className="text-[11px] text-stone-500">{t.serviceTitle}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-stone-900 font-medium">
                        {t.customerName} → {t.providerName}
                      </div>
                      <div className="text-[11px] text-stone-500">{t.paymentMethod}</div>
                    </td>
                    <td className="py-3 px-3 font-bold text-stone-900 tabular-nums whitespace-nowrap">
                      PKR {Number(t.amount || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-bold text-emerald-800">{t.paymentStatus}</span>
                    </td>
                    <td className="py-3 px-3 text-stone-600 tabular-nums whitespace-nowrap">
                      {new Date(t.paidAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedReceipt(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 bg-white hover:bg-stone-100 font-semibold text-stone-700 cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>View</span>
                      </button>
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

      {/* Receipt Modal */}
      {selectedReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedReceipt(null);
          }}
        >
          <div className="bg-white rounded-xl max-w-md w-full p-6 border border-stone-200 shadow-xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <div className="font-mono font-bold text-emerald-800">
                  {selectedReceipt.receiptNumber}
                </div>
                <h3 className="text-base font-bold text-stone-900">Simulated Wallet Receipt</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="p-1 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 tabular-nums">
              <div className="flex justify-between">
                <span className="text-stone-500">Transaction ID</span>
                <span className="font-mono font-bold text-stone-900">
                  {selectedReceipt.transactionId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Booking Reference</span>
                <span className="font-mono font-bold text-emerald-800">
                  {selectedReceipt.trackingId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Service</span>
                <span className="font-semibold text-stone-900">{selectedReceipt.serviceTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Customer</span>
                <span className="font-semibold text-stone-900">{selectedReceipt.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Provider</span>
                <span className="font-semibold text-stone-900">{selectedReceipt.providerName}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-stone-200">
                <span className="text-stone-500">Gross Settled Amount</span>
                <span className="font-bold text-stone-900">
                  PKR {Number(selectedReceipt.amount).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Platform Fee (10%)</span>
                <span className="text-stone-700">
                  PKR {Number(selectedReceipt.platformFee).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between font-bold text-emerald-800">
                <span>Provider Net Earning</span>
                <span>PKR {Number(selectedReceipt.providerEarning).toLocaleString()}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-stone-200 text-stone-500">
                <span>Settled Timestamp</span>
                <span>{new Date(selectedReceipt.paidAt).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
