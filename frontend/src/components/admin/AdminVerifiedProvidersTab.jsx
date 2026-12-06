import React, { useState, useEffect, useCallback } from 'react';
import { Search, ShieldCheck, Eye, Ban, CheckCircle2, X } from 'lucide-react';
import { adminService } from '../../services/adminService';

export const AdminVerifiedProvidersTab = ({ onDataChanged }) => {
  const [providers, setProviders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [accountStatusFilter, setAccountStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [detailData, setDetailData] = useState(null);
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [isMutating, setIsMutating] = useState(false);

  const loadProviders = useCallback(async () => {
    setIsLoading(true);
    try {
      const [res, catRes] = await Promise.all([
        adminService.listProviders({
          search: search.trim(),
          status: 'Approved',
          category: categoryFilter,
          accountStatus: accountStatusFilter,
          page,
          limit: 12
        }),
        adminService.listCategories().catch(() => [])
      ]);
      setProviders(res.providers || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
      setCategories(catRes);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load verified providers.' });
    } finally {
      setIsLoading(false);
    }
  }, [search, categoryFilter, accountStatusFilter, page]);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  const handleOpenDetail = async (providerId) => {
    try {
      const data = await adminService.getProviderDetail(providerId);
      setDetailData(data);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load provider profile.' });
    }
  };

  const handleReactivate = async (provider) => {
    setIsMutating(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.toggleProviderStatus(provider.id, true);
      setFeedback({ type: 'success', text: res.message });
      await loadProviders();
      if (detailData?.provider?.id === provider.id) {
        setDetailData((prev) => ({ ...prev, provider: res.provider }));
      }
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not reactivate provider.' });
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmSuspend = async (e) => {
    e.preventDefault();
    if (!suspendTarget) return;
    setIsMutating(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.toggleProviderStatus(
        suspendTarget.id,
        false,
        suspendReason.trim()
      );
      setFeedback({ type: 'success', text: res.message });
      setSuspendTarget(null);
      setSuspendReason('');
      await loadProviders();
      if (detailData?.provider?.id === suspendTarget.id) {
        setDetailData((prev) => ({ ...prev, provider: res.provider }));
      }
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not suspend provider.' });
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
              <ShieldCheck className="w-4 h-4 text-emerald-800" aria-hidden="true" />
              <span>Verified Provider Directory</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
              {total} approved marketplace provider{total === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-5">
          <div className="sm:col-span-6 relative">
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
              placeholder="Search business name, provider, phone, city..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 focus:outline-hidden focus:border-stone-900"
            />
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
          <div className="sm:col-span-3">
            <select
              value={accountStatusFilter}
              onChange={(e) => {
                setAccountStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs font-medium text-stone-900 bg-white focus:outline-hidden focus:border-stone-900"
            >
              <option value="">All Account States</option>
              <option value="active">Active Only</option>
              <option value="suspended">Suspended Only</option>
            </select>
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
          <div className="py-12 text-center text-xs text-stone-500">
            Loading verified providers...
          </div>
        ) : providers.length === 0 ? (
          <div className="py-12 text-center rounded-lg bg-[#faf9f6] border border-stone-200/80 text-xs text-stone-600">
            No approved providers match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 font-semibold">
                  <th className="py-2.5 pr-3">Provider / Business</th>
                  <th className="py-2.5 px-3">Category &amp; Area</th>
                  <th className="py-2.5 px-3">Bookings</th>
                  <th className="py-2.5 px-3">Registered</th>
                  <th className="py-2.5 px-3">Account</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {providers.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50/70">
                    <td className="py-3 pr-3">
                      <div className="font-bold text-stone-900">{p.businessName || p.name}</div>
                      <div className="text-[11px] text-stone-500">
                        {p.name} · {p.phone}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-stone-800">{p.serviceCategory}</div>
                      <div className="text-[11px] text-stone-500">
                        {p.area}, {p.city}
                      </div>
                    </td>
                    <td className="py-3 px-3 tabular-nums">
                      <div className="font-bold text-stone-900">
                        {p.bookingSummary?.total || 0} total
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {p.bookingSummary?.completed || 0} completed
                      </div>
                    </td>
                    <td className="py-3 px-3 text-stone-600 tabular-nums whitespace-nowrap">
                      {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          p.isActive !== false ? 'text-emerald-800' : 'text-rose-700'
                        }`}
                      >
                        {p.isActive !== false ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 bg-white hover:bg-stone-100 font-semibold text-stone-700 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Profile</span>
                        </button>
                        {p.isActive !== false ? (
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => {
                              setSuspendTarget(p);
                              setSuspendReason('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 font-semibold cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Suspend</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => handleReactivate(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-800 hover:bg-emerald-900 text-white font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Reactivate</span>
                          </button>
                        )}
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

      {/* Provider Detail Modal */}
      {detailData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/55"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailData(null);
          }}
        >
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[86vh] flex flex-col border border-stone-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  {detailData.provider.businessName || detailData.provider.name}
                </h3>
                <p className="text-xs text-stone-500">
                  {detailData.provider.serviceCategory} ·{' '}
                  {detailData.provider.isActive !== false ? 'Active Account' : 'Suspended Account'}
                </p>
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
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                <div className="p-3 rounded-lg bg-[#faf9f6] border border-stone-200">
                  <div className="text-stone-500">Total Jobs</div>
                  <div className="text-lg font-extrabold text-stone-900">
                    {detailData.summary.totalBookings}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#faf9f6] border border-stone-200">
                  <div className="text-stone-500">Completed</div>
                  <div className="text-lg font-extrabold text-emerald-800">
                    {detailData.summary.completedBookings}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#faf9f6] border border-stone-200">
                  <div className="text-stone-500">Cancelled</div>
                  <div className="text-lg font-extrabold text-stone-900">
                    {detailData.summary.cancelledBookings}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#faf9f6] border border-stone-200">
                  <div className="text-stone-500">Sim. Earnings</div>
                  <div className="text-base font-extrabold text-emerald-800">
                    PKR {Number(detailData.summary.simulatedEarnings || 0).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-stone-900">Assigned Bookings</div>
                {detailData.bookings.length === 0 ? (
                  <p className="text-stone-500">No bookings assigned yet.</p>
                ) : (
                  <div className="divide-y divide-stone-100 border border-stone-200 rounded-lg">
                    {detailData.bookings.slice(0, 12).map((b) => (
                      <div key={b.id} className="p-3 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-emerald-800 mr-2">
                            {b.trackingId}
                          </span>
                          <span className="font-semibold text-stone-900">{b.serviceTitle}</span>
                          <div className="text-[11px] text-stone-500">
                            Customer: {b.customerName} · {b.scheduledDate}
                          </div>
                        </div>
                        <span className="font-bold text-stone-800">{b.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Suspend Confirmation Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60">
          <form
            onSubmit={handleConfirmSuspend}
            className="bg-white rounded-xl max-w-md w-full p-6 border border-stone-200 shadow-xl space-y-4"
          >
            <h3 className="text-base font-bold text-stone-900">
              Suspend {suspendTarget.businessName || suspendTarget.name}?
            </h3>
            <p className="text-xs text-stone-600">
              Active sessions will be revoked immediately and this provider will no longer appear in customer booking results. Historical bookings are preserved.
            </p>
            <input
              type="text"
              required
              minLength={4}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Enter suspension reason (min 4 chars)..."
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 focus:outline-hidden focus:border-stone-900"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-stone-300 text-xs font-semibold text-stone-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isMutating}
                className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Suspension
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
