import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  FileBadge2,
  FileText,
  X,
  Download
} from 'lucide-react';
import { adminService } from '../../services/adminService';

const STATUS_TABS = ['All', 'Pending', 'Approved', 'Rejected'];

export const AdminProviderAppsTab = ({ onDataChanged }) => {
  const [providers, setProviders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [actionBusyId, setActionBusyId] = useState(null);

  const [selectedProvider, setSelectedProvider] = useState(null);
  const [rejectModalProvider, setRejectModalProvider] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const [docPreview, setDocPreview] = useState(null); // { originalName, url, mimeType }
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const list = await adminService.listCategories();
      setCategories(list);
    } catch {
      setCategories([]);
    }
  }, []);

  const loadProviders = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await adminService.listProviders({
        search: search.trim(),
        status: statusFilter,
        category: categoryFilter,
        page,
        limit: 12
      });
      setProviders(data.providers || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load provider applications.' });
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, categoryFilter, page]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  useEffect(() => {
    return () => {
      if (docPreview?.url) URL.revokeObjectURL(docPreview.url);
    };
  }, [docPreview]);

  const closeDocPreview = () => {
    if (docPreview?.url) URL.revokeObjectURL(docPreview.url);
    setDocPreview(null);
  };

  const handleOpenDocument = async (providerId, doc) => {
    setIsLoadingDoc(true);
    setFeedback({ type: '', text: '' });
    try {
      if (docPreview?.url) URL.revokeObjectURL(docPreview.url);
      const { url, mimeType } = await adminService.fetchSecureDocumentBlobUrl(
        providerId,
        doc.filename
      );
      setDocPreview({
        originalName: doc.originalName || doc.filename,
        mimeType: doc.mimeType || mimeType,
        url
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not load secure document.' });
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleApprove = async (providerId) => {
    setActionBusyId(providerId);
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.approveProvider(providerId);
      setFeedback({ type: 'success', text: res.message || 'Provider approved.' });
      if (selectedProvider?.id === providerId && res.provider) {
        setSelectedProvider(res.provider);
      }
      await loadProviders();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to approve provider.' });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectModalProvider) return;
    if (rejectReason.trim().length < 5) {
      setFeedback({
        type: 'error',
        text: 'Please provide a clear rejection reason (minimum 5 characters).'
      });
      return;
    }
    setActionBusyId(rejectModalProvider.id);
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.rejectProvider(rejectModalProvider.id, rejectReason.trim());
      setFeedback({ type: 'success', text: res.message || 'Provider rejected.' });
      if (selectedProvider?.id === rejectModalProvider.id && res.provider) {
        setSelectedProvider(res.provider);
      }
      setRejectModalProvider(null);
      setRejectReason('');
      await loadProviders();
      if (onDataChanged) onDataChanged();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to reject provider.' });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              Provider Application Verification Queue
            </h2>
            <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
              {total} provider application{total === 1 ? '' : 's'} matching current filters
            </p>
          </div>

          <div className="inline-flex p-1 bg-stone-100 rounded-lg border border-stone-200/80 self-start">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                id={`admin-filter-${tab.toLowerCase()}`}
                onClick={() => {
                  setStatusFilter(tab);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  statusFilter === tab
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Search & Category Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-5">
          <div className="sm:col-span-7 relative">
            <Search
              className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="admin-apps-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search provider name, business, email, phone, or city..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 bg-white focus:outline-hidden focus:border-stone-900"
            />
          </div>

          <div className="sm:col-span-5">
            <select
              aria-label="Filter by service category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs font-medium text-stone-900 bg-white focus:outline-hidden focus:border-stone-900"
            >
              <option value="">All Service Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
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
            Loading provider applications...
          </div>
        ) : providers.length === 0 ? (
          <div className="py-12 text-center rounded-lg bg-[#faf9f6] border border-stone-200/80 text-xs text-stone-600">
            No provider applications found for the selected criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 font-semibold">
                  <th className="py-2.5 pr-3">Applicant / Business</th>
                  <th className="py-2.5 px-3">Category &amp; Area</th>
                  <th className="py-2.5 px-3">Verification Ref</th>
                  <th className="py-2.5 px-3">Applied</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {providers.map((p) => {
                  const isBusy = actionBusyId === p.id;
                  const docsCount = p.verificationDocuments?.length || 0;
                  return (
                    <tr key={p.id} id={`provider-row-${p.id}`} className="hover:bg-stone-50/70">
                      <td className="py-3 pr-3">
                        <div className="font-bold text-stone-900">{p.businessName || p.name}</div>
                        <div className="text-[11px] text-stone-500">
                          {p.name} · {p.email}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-stone-800">{p.serviceCategory}</div>
                        <div className="text-[11px] text-stone-500">
                          {p.area}, {p.city}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-stone-700">
                        <div>{p.documentReference || 'N/A'}</div>
                        <div className="text-stone-400 font-sans">
                          {docsCount} file{docsCount === 1 ? '' : 's'} uploaded
                        </div>
                      </td>
                      <td className="py-3 px-3 text-stone-600 tabular-nums whitespace-nowrap">
                        {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            p.approvalStatus === 'Approved'
                              ? 'text-emerald-800'
                              : p.approvalStatus === 'Rejected'
                                ? 'text-rose-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {p.approvalStatus}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedProvider(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 bg-white hover:bg-stone-100 font-semibold text-stone-700 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Inspect</span>
                          </button>

                          {p.approvalStatus !== 'Approved' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleApprove(p.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Approve</span>
                            </button>
                          )}

                          {p.approvalStatus !== 'Rejected' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectModalProvider(p);
                                setRejectReason('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-rose-300 bg-white hover:bg-rose-50 disabled:opacity-50 text-rose-700 font-semibold cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Reject</span>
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

      {/* Full Application Profile & Verification Document Inspector Modal */}
      {selectedProvider && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/55"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedProvider(null);
          }}
        >
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[88vh] flex flex-col border border-stone-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  {selectedProvider.businessName || selectedProvider.name}
                </h3>
                <p className="text-xs text-stone-500">
                  {selectedProvider.serviceCategory} · Status: {selectedProvider.approvalStatus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProvider(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#faf9f6] p-4 rounded-lg border border-stone-200/80">
                <div>
                  <span className="text-stone-500">Applicant Name:</span>{' '}
                  <strong className="text-stone-900">{selectedProvider.name}</strong>
                </div>
                <div>
                  <span className="text-stone-500">Email:</span>{' '}
                  <strong className="text-stone-900">{selectedProvider.email}</strong>
                </div>
                <div>
                  <span className="text-stone-500">Phone:</span>{' '}
                  <strong className="text-stone-900 tabular-nums">{selectedProvider.phone}</strong>
                </div>
                <div>
                  <span className="text-stone-500">Location:</span>{' '}
                  <strong className="text-stone-900">
                    {selectedProvider.area}, {selectedProvider.city}
                  </strong>
                </div>
                <div>
                  <span className="text-stone-500">Email Verified:</span>{' '}
                  <strong className="text-stone-900">
                    {selectedProvider.isEmailVerified ? 'Yes' : 'Pending'}
                  </strong>
                </div>
                <div>
                  <span className="text-stone-500">CNIC / License Ref:</span>{' '}
                  <strong className="font-mono text-stone-900">
                    {selectedProvider.documentReference || 'N/A'}
                  </strong>
                </div>
                <div>
                  <span className="text-stone-500">Experience:</span>{' '}
                  <strong className="text-stone-900 tabular-nums">
                    {selectedProvider.yearsExperience ? `${selectedProvider.yearsExperience} yr(s)` : 'Not specified'}
                  </strong>
                </div>
                <div>
                  <span className="text-stone-500">Verification Stage:</span>{' '}
                  <strong className="text-[#185c37]">
                    {selectedProvider.verificationStage || selectedProvider.approvalStatus}
                  </strong>
                </div>
              </div>

              <div>
                <div className="font-bold text-stone-800 mb-1">Provider Bio &amp; Skills</div>
                <p className="text-stone-600 leading-relaxed">
                  {selectedProvider.shortDescription || selectedProvider.bio || 'No bio provided.'}
                </p>
              </div>

              {selectedProvider.rejectionReason && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
                  <strong>Last Rejection Reason:</strong> {selectedProvider.rejectionReason}
                </div>
              )}

              <div>
                <div className="font-bold text-stone-800 mb-2 flex items-center gap-1.5">
                  <FileBadge2 className="w-4 h-4 text-[#185c37]" aria-hidden="true" />
                  <span>Uploaded Verification Documents (Protected Admin Stream)</span>
                </div>
                {!selectedProvider.verificationDocuments ||
                selectedProvider.verificationDocuments.length === 0 ? (
                  <p className="text-stone-500 italic">
                    No files uploaded during registration (reference number only).
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedProvider.verificationDocuments.map((doc) => (
                      <div
                        key={doc.filename}
                        className="flex items-center justify-between gap-3 p-3 rounded-lg border border-stone-200 bg-[#f4f6f5]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-[#185c37] shrink-0" />
                          <div className="min-w-0">
                            <div className="font-semibold text-stone-900 truncate">
                              {doc.originalName}
                            </div>
                            <div className="text-[11px] text-stone-500 tabular-nums">
                              {doc.mimeType} · {Math.max(1, Math.round((doc.size || 0) / 1024))} KB
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isLoadingDoc}
                          onClick={() => handleOpenDocument(selectedProvider.id, doc)}
                          className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer shrink-0"
                        >
                          {isLoadingDoc ? 'Loading...' : 'View Securely'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {Array.isArray(selectedProvider.verificationHistory) &&
                selectedProvider.verificationHistory.length > 0 && (
                  <div>
                    <div className="font-bold text-stone-800 mb-2">
                      Verification History (Append-Only Audit Trail)
                    </div>
                    <div className="space-y-2">
                      {selectedProvider.verificationHistory.map((entry, idx) => (
                        <div
                          key={`${entry.stage || entry.status}-${idx}`}
                          className="p-2.5 rounded-lg bg-[#f4f6f5] border border-[#e6eae8] flex items-start justify-between gap-3"
                        >
                          <div>
                            <div className="font-bold text-slate-900">
                              {entry.stage || entry.status}{' '}
                              <span className="font-normal text-slate-500">
                                · {entry.actorName || entry.changedBy || 'System'} ({entry.actorRole || entry.changedByRole || 'Role'})
                              </span>
                            </div>
                            {entry.note && (
                              <div className="text-slate-600 mt-0.5">{entry.note}</div>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                            {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>

            <div className="px-6 py-4 border-t border-stone-200 flex items-center justify-end gap-2 bg-[#faf9f6]">
              {selectedProvider.approvalStatus !== 'Approved' && (
                <button
                  type="button"
                  disabled={actionBusyId === selectedProvider.id}
                  onClick={() => handleApprove(selectedProvider.id)}
                  className="px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                >
                  Approve Application
                </button>
              )}
              {selectedProvider.approvalStatus !== 'Rejected' && (
                <button
                  type="button"
                  disabled={actionBusyId === selectedProvider.id}
                  onClick={() => {
                    setRejectModalProvider(selectedProvider);
                    setRejectReason('');
                  }}
                  className="px-4 py-2 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                >
                  Reject with Reason
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rejection Reason Modal */}
      {rejectModalProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60">
          <form
            onSubmit={handleConfirmReject}
            className="bg-white rounded-xl max-w-md w-full p-6 border border-stone-200 shadow-xl space-y-4"
          >
            <h3 className="text-base font-bold text-stone-900">
              Reject {rejectModalProvider.businessName || rejectModalProvider.name}
            </h3>
            <p className="text-xs text-stone-600">
              Provide a clear reason. This note is stored on the application and emailed to {rejectModalProvider.email}.
            </p>
            <textarea
              id={`reject-reason-${rejectModalProvider.id}`}
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Uploaded CNIC document was blurry or reference could not be matched."
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 focus:outline-hidden focus:border-stone-900"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalProvider(null)}
                className="px-3.5 py-2 rounded-lg border border-stone-300 text-xs font-semibold text-stone-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === rejectModalProvider.id}
                className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Authenticated Secure Document Preview Modal */}
      {docPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/75"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDocPreview();
          }}
        >
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col border border-stone-200 shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
              <div className="text-xs font-bold text-stone-900 truncate">
                Verification Document: {docPreview.originalName}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={docPreview.url}
                  download={docPreview.originalName}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={closeDocPreview}
                  aria-label="Close document viewer"
                  className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 bg-stone-100 flex-1 overflow-auto flex items-center justify-center min-h-[360px]">
              {docPreview.mimeType.includes('pdf') ? (
                <iframe
                  title={docPreview.originalName}
                  src={docPreview.url}
                  className="w-full h-[65vh] rounded border border-stone-300 bg-white"
                />
              ) : (
                <img
                  src={docPreview.url}
                  alt={docPreview.originalName}
                  className="max-w-full max-h-[68vh] rounded border border-stone-300 object-contain bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
