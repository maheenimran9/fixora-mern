import React, { useState, useEffect, useCallback } from 'react';
import { Wallet, Search, Receipt, X } from 'lucide-react';
import { adminService } from '../../services/adminService';

const TYPE_STYLES = {
  DEBIT: 'bg-slate-100 text-slate-800 border-slate-200',
  CREDIT: 'bg-sky-50 text-sky-800 border-sky-200',
  REFUND: 'bg-amber-50 text-amber-800 border-amber-200',
  EARNING: 'bg-[#e9f4ee] text-[#185c37] border-[#c4e2d0]'
};

export const AdminPaymentsTab = () => {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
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
        type: typeFilter,
        startDate,
        endDate,
        page,
        limit: 15
      });
      setTransactions(res.transactions || []);
      setSummary(res.summary || null);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setError(err.message || 'Unable to load wallet transactions.');
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, typeFilter, startDate, endDate, page]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  return (
    <div className="space-y-5">
      {/* Revenue KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="skillsphere-hero-card rounded-2xl border border-[#12472b] p-5 text-white">
          <div className="text-xs font-semibold text-emerald-100">Net Wallet Revenue</div>
          <div className="text-2xl font-bold mt-2 font-heading">
            Rs. {Number(summary?.simulatedRevenue || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-100/80 mt-1">
            {summary?.completedCount || 0} completed ledger entries
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#e6eae8] p-5 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Platform Commission (10%)</div>
          <div className="text-2xl font-bold text-slate-900 mt-2 font-heading">
            Rs. {Number(summary?.platformFees || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Auto-calculated on provider settlement
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#e6eae8] p-5 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Refunded to Customers</div>
          <div className="text-2xl font-bold text-slate-900 mt-2 font-heading">
            Rs. {Number(summary?.refundedAmount || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {summary?.refundedCount || 0} refund record(s)
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#e6eae8] p-5 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Wallet Credits Issued</div>
          <div className="text-2xl font-bold text-[#185c37] mt-2 font-heading">
            Rs. {Number(summary?.demoCreditsIssued || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Customer wallet top-ups
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#e6eae8] p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 font-heading flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#185c37]" aria-hidden="true" />
              <span>Sahulat Wallet Ledger</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Complete record of wallet top-ups, booking payments, refunds, and 90% provider payouts.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-5">
          <div className="sm:col-span-4 relative">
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
              placeholder="Search TXN-, SH-, customer, provider..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#e6eae8] bg-[#f4f6f5] focus:bg-white text-xs text-slate-900 focus:outline-hidden focus:border-[#185c37]"
            />
          </div>
          <div className="sm:col-span-2">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by transaction type"
              className="w-full px-3 py-2 rounded-xl border border-[#e6eae8] text-xs font-medium text-slate-900 bg-white focus:outline-hidden focus:border-[#185c37]"
            >
              <option value="All">All Types</option>
              <option value="DEBIT">DEBIT (Booking Pay)</option>
              <option value="CREDIT">CREDIT (Demo Top-Up)</option>
              <option value="REFUND">REFUND</option>
              <option value="EARNING">EARNING (Provider)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="w-full px-3 py-2 rounded-xl border border-[#e6eae8] text-xs font-medium text-slate-900 bg-white focus:outline-hidden focus:border-[#185c37]"
            >
              <option value="All">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="Pending">Pending</option>
              <option value="Refunded">Refunded</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#e6eae8] text-xs text-slate-900 tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#e6eae8] text-xs text-slate-900 tabular-nums"
            />
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading ledger...</div>
        ) : transactions.length === 0 ? (
          <div className="py-12 text-center rounded-xl bg-[#f4f6f5] border border-[#e6eae8] text-xs text-slate-600">
            No wallet transactions match your filters yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e6eae8] text-slate-500 font-semibold">
                  <th className="py-2.5 pr-3">Transaction</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Booking / Ref</th>
                  <th className="py-2.5 px-3">Account</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Balance Trail</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 pl-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1ef]">
                {transactions.map((t) => {
                  const txType = t.transactionType || 'DEBIT';
                  const hasBalanceTrail =
                    t.previousBalance !== undefined &&
                    t.previousBalance !== null &&
                    t.newBalance !== undefined &&
                    t.newBalance !== null;
                  return (
                    <tr key={t.id} className="hover:bg-[#f4f6f5]/70">
                      <td className="py-3 pr-3 font-mono">
                        <div className="font-bold text-slate-900">{t.transactionId}</div>
                        <div className="text-[11px] text-slate-500">{t.receiptNumber}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                            TYPE_STYLES[txType] || TYPE_STYLES.DEBIT
                          }`}
                        >
                          {txType}
                        </span>
                        {t.isDemoCredit && (
                          <div className="text-[10px] text-sky-700 font-medium mt-0.5">
                            Top-Up
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-[#185c37]">
                          {t.trackingId || 'WALLET'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                          {t.serviceTitle}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-900 font-medium">
                          {t.customerName}
                          {t.providerName ? ` → ${t.providerName}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500">{t.paymentMethod}</div>
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        Rs. {Number(t.amount || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                        {hasBalanceTrail
                          ? `Rs. ${Number(t.previousBalance).toLocaleString()} → Rs. ${Number(
                              t.newBalance
                            ).toLocaleString()}`
                          : '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {new Date(t.paidAt || t.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e6eae8] bg-white hover:bg-[#f4f6f5] font-semibold text-slate-700 cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 pt-4 border-t border-[#e6eae8] flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-[#e6eae8] disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-[#e6eae8] disabled:opacity-40 cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedReceipt(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-[#e6eae8] shadow-xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#e6eae8] pb-3">
              <div>
                <div className="font-mono font-bold text-[#185c37]">
                  {selectedReceipt.receiptNumber}
                </div>
                <h3 className="text-base font-bold text-slate-900 font-heading">
                  Sahulat Wallet Receipt
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="p-1 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction ID</span>
                <span className="font-mono font-bold text-slate-900">
                  {selectedReceipt.transactionId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Type</span>
                <span className="font-bold text-slate-900">
                  {selectedReceipt.transactionType || 'DEBIT'}
                  {selectedReceipt.isDemoCredit ? ' (Top-Up)' : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Booking Reference</span>
                <span className="font-mono font-bold text-[#185c37]">
                  {selectedReceipt.trackingId || 'Wallet Top-Up'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Description</span>
                <span className="font-semibold text-slate-900 text-right max-w-[220px]">
                  {selectedReceipt.serviceTitle}
                </span>
              </div>
              {selectedReceipt.previousBalance !== undefined &&
                selectedReceipt.previousBalance !== null && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Wallet Balance Change</span>
                    <span className="font-semibold text-slate-900">
                      Rs. {Number(selectedReceipt.previousBalance).toLocaleString()} → Rs.{' '}
                      {Number(selectedReceipt.newBalance).toLocaleString()}
                    </span>
                  </div>
                )}
              <div className="flex justify-between pt-2 border-t border-[#e6eae8]">
                <span className="text-slate-500">Amount</span>
                <span className="font-bold text-slate-900">
                  Rs. {Number(selectedReceipt.amount || 0).toLocaleString()}
                </span>
              </div>
              {Number(selectedReceipt.platformFee || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Platform Fee (10%)</span>
                  <span className="text-slate-700">
                    Rs. {Number(selectedReceipt.platformFee).toLocaleString()}
                  </span>
                </div>
              )}
              {Number(selectedReceipt.providerEarning || 0) > 0 && (
                <div className="flex justify-between font-bold text-[#185c37]">
                  <span>Provider Net Earning (90%)</span>
                  <span>Rs. {Number(selectedReceipt.providerEarning).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#e6eae8] text-slate-500">
                <span>Recorded</span>
                <span>{new Date(selectedReceipt.paidAt || selectedReceipt.createdAt).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
