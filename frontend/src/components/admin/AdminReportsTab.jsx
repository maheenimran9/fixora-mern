import React, { useState, useEffect, useCallback } from 'react';
import { BarChart3, Download, Activity, FileText } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { adminService } from '../../services/adminService';

export const AdminReportsTab = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const [categories, setCategories] = useState([]);

  const [report, setReport] = useState(null);
  const [activities, setActivities] = useState([]);
  const [actPage, setActPage] = useState(1);
  const [actTotalPages, setActTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState('');
  const [error, setError] = useState('');

  const loadReportsAndLogs = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [repRes, catRes, actRes] = await Promise.all([
        adminService.getReports({ startDate, endDate, category, city: city.trim() }),
        adminService.listCategories().catch(() => []),
        adminService.listActivities({ page: actPage, limit: 12 })
      ]);
      setReport(repRes);
      setCategories(catRes);
      setActivities(actRes.activities || []);
      setActTotalPages(actRes.totalPages || 1);
    } catch (err) {
      setError(err.message || 'Unable to generate marketplace report.');
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate, category, city, actPage]);

  useEffect(() => {
    loadReportsAndLogs();
  }, [loadReportsAndLogs]);

  const handleExport = async (type) => {
    setIsExporting(type);
    setError('');
    try {
      await adminService.downloadReportCsv({
        type,
        startDate,
        endDate,
        category,
        city: city.trim()
      });
    } catch (err) {
      setError(err.message || 'Failed to download CSV report.');
    } finally {
      setIsExporting('');
    }
  };

  const handleExportPdf = () => {
    if (!report) return;
    setIsExporting('pdf');
    setError('');
    try {
      const doc = new jsPDF();
      const s = report.summary || {};
      doc.setFontSize(16);
      doc.setTextColor(24, 92, 55);
      doc.text('Sahulat Marketplace Report', 14, 18);

      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      const filterLine = [
        startDate ? `From: ${startDate}` : null,
        endDate ? `To: ${endDate}` : null,
        category ? `Category: ${category}` : null,
        city.trim() ? `City/Area: ${city.trim()}` : null
      ]
        .filter(Boolean)
        .join(' | ');
      doc.text(
        `Generated: ${new Date().toLocaleString()}${filterLine ? ` | ${filterLine}` : ''}`,
        14,
        24
      );

      autoTable(doc, {
        startY: 30,
        head: [['Metric', 'Value']],
        body: [
          ['Filtered Bookings', String(s.totalBookings ?? 0)],
          ['Completed Bookings', String(s.completedBookings ?? 0)],
          ['Cancelled / Rejected', String((s.cancelledBookings || 0) + (s.rejectedBookings || 0))],
          ['Completion Rate', `${s.completionRate ?? 0}%`],
          ['Wallet Revenue', `PKR ${Number(s.simulatedRevenue || 0).toLocaleString()}`]
        ],
        headStyles: { fillColor: [24, 92, 55] },
        styles: { fontSize: 9 }
      });

      if ((report.byCategory || []).length > 0) {
        autoTable(doc, {
          startY: (doc.lastAutoTable?.finalY || 70) + 8,
          head: [['Category', 'Bookings', 'Completed', 'Revenue (PKR)']],
          body: report.byCategory.map((r) => [
            r.category,
            String(r.bookingsCount),
            String(r.completedCount),
            Number(r.revenue || 0).toLocaleString()
          ]),
          headStyles: { fillColor: [24, 92, 55] },
          styles: { fontSize: 8 }
        });
      }

      if ((report.providerPerformance || []).length > 0) {
        autoTable(doc, {
          startY: (doc.lastAutoTable?.finalY || 110) + 8,
          head: [['Provider', 'Category & City', 'Assigned', 'Completed', 'Revenue (PKR)']],
          body: report.providerPerformance.slice(0, 20).map((p) => [
            p.businessName,
            `${p.serviceCategory} - ${p.city}`,
            String(p.totalBookings),
            String(p.completedBookings),
            Number(p.revenue || 0).toLocaleString()
          ]),
          headStyles: { fillColor: [24, 92, 55] },
          styles: { fontSize: 8 }
        });
      }

      doc.save(`sahulat-report-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (err) {
      setError(err.message || 'Failed to generate PDF report.');
    } finally {
      setIsExporting('');
    }
  };

  const summary = report?.summary || {};

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-800" aria-hidden="true" />
              <span>Marketplace Reports &amp; CSV Export</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Real-time aggregated analytics across bookings, areas, providers, and wallet settlements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="btn-export-bookings-csv"
              disabled={Boolean(isExporting)}
              onClick={() => handleExport('bookings')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isExporting === 'bookings' ? 'Exporting...' : 'Bookings CSV'}</span>
            </button>
            <button
              type="button"
              id="btn-export-providers-csv"
              disabled={Boolean(isExporting)}
              onClick={() => handleExport('providers')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isExporting === 'providers' ? 'Exporting...' : 'Providers CSV'}</span>
            </button>
            <button
              type="button"
              id="btn-export-transactions-csv"
              disabled={Boolean(isExporting)}
              onClick={() => handleExport('transactions')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isExporting === 'transactions' ? 'Exporting...' : 'Revenue CSV'}</span>
            </button>
            <button
              type="button"
              id="btn-export-report-pdf"
              disabled={Boolean(isExporting) || isLoading || !report}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-800/30 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isExporting === 'pdf' ? 'Building PDF...' : 'Download PDF'}</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-5">
          <div className="sm:col-span-3">
            <input
              type="date"
              aria-label="Report start date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 tabular-nums"
            />
          </div>
          <div className="sm:col-span-3">
            <input
              type="date"
              aria-label="Report end date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900 tabular-nums"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs font-medium text-stone-900 bg-white"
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
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Filter city or area..."
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs text-stone-900"
            />
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="py-10 text-center text-xs text-stone-500">Generating report...</div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums text-xs">
              <div className="p-3.5 rounded-lg bg-[#faf9f6] border border-stone-200">
                <div className="text-stone-500">Filtered Bookings</div>
                <div className="text-xl font-extrabold text-stone-900 mt-1">
                  {summary.totalBookings ?? 0}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#faf9f6] border border-stone-200">
                <div className="text-stone-500">Completed</div>
                <div className="text-xl font-extrabold text-emerald-800 mt-1">
                  {summary.completedBookings ?? 0}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#faf9f6] border border-stone-200">
                <div className="text-stone-500">Cancelled / Rejected</div>
                <div className="text-xl font-extrabold text-rose-700 mt-1">
                  {(summary.cancelledBookings || 0) + (summary.rejectedBookings || 0)}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#faf9f6] border border-stone-200">
                <div className="text-stone-500">Completion Rate</div>
                <div className="text-xl font-extrabold text-stone-900 mt-1">
                  {summary.completionRate ?? 0}%
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#faf9f6] border border-stone-200">
                <div className="text-stone-500">Wallet Revenue</div>
                <div className="text-lg font-extrabold text-emerald-800 mt-1">
                  PKR {Number(summary.simulatedRevenue || 0).toLocaleString()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Bookings by Category */}
              <div className="border border-stone-200 rounded-lg p-4">
                <h3 className="text-xs font-bold text-stone-900 mb-3">
                  Bookings &amp; Revenue by Category
                </h3>
                {(report?.byCategory || []).length === 0 ? (
                  <p className="text-xs text-stone-500">No data in range.</p>
                ) : (
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-stone-200 text-stone-500">
                        <th className="py-1.5">Category</th>
                        <th className="py-1.5 text-right">Total</th>
                        <th className="py-1.5 text-right">Done</th>
                        <th className="py-1.5 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {report.byCategory.map((row) => (
                        <tr key={row.category}>
                          <td className="py-2 font-medium text-stone-800">{row.category}</td>
                          <td className="py-2 text-right">{row.bookingsCount}</td>
                          <td className="py-2 text-right text-emerald-800 font-semibold">
                            {row.completedCount}
                          </td>
                          <td className="py-2 text-right font-bold">
                            PKR {Number(row.revenue || 0).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Bookings by City / Area */}
              <div className="border border-stone-200 rounded-lg p-4">
                <h3 className="text-xs font-bold text-stone-900 mb-3">
                  Bookings by City &amp; Neighborhood
                </h3>
                {(report?.byArea || []).length === 0 ? (
                  <p className="text-xs text-stone-500">No area breakdown yet.</p>
                ) : (
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-stone-200 text-stone-500">
                        <th className="py-1.5">City / Area</th>
                        <th className="py-1.5 text-right">Total</th>
                        <th className="py-1.5 text-right">Done</th>
                        <th className="py-1.5 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {report.byArea.slice(0, 8).map((row) => (
                        <tr key={row.location}>
                          <td className="py-2 font-medium text-stone-800">{row.location}</td>
                          <td className="py-2 text-right">{row.bookingsCount}</td>
                          <td className="py-2 text-right text-emerald-800 font-semibold">
                            {row.completedCount}
                          </td>
                          <td className="py-2 text-right font-bold">
                            PKR {Number(row.revenue || 0).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Provider Performance Table */}
            <div className="border border-stone-200 rounded-lg p-4">
              <h3 className="text-xs font-bold text-stone-900 mb-3">
                Provider Performance Summary
              </h3>
              {(report?.providerPerformance || []).length === 0 ? (
                <p className="text-xs text-stone-500">No provider activity yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-stone-200 text-stone-500">
                        <th className="py-1.5 pr-3">Provider</th>
                        <th className="py-1.5 px-3">Category &amp; City</th>
                        <th className="py-1.5 px-3 text-right">Assigned</th>
                        <th className="py-1.5 px-3 text-right">Completed</th>
                        <th className="py-1.5 px-3 text-right">Cancelled</th>
                        <th className="py-1.5 pl-3 text-right">Sim. Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {report.providerPerformance.slice(0, 12).map((p) => (
                        <tr key={p.providerId}>
                          <td className="py-2 pr-3 font-semibold text-stone-900">
                            {p.businessName}
                          </td>
                          <td className="py-2 px-3 text-stone-600">
                            {p.serviceCategory} · {p.city}
                          </td>
                          <td className="py-2 px-3 text-right">{p.totalBookings}</td>
                          <td className="py-2 px-3 text-right font-bold text-emerald-800">
                            {p.completedBookings}
                          </td>
                          <td className="py-2 px-3 text-right text-rose-700">
                            {p.cancelledBookings}
                          </td>
                          <td className="py-2 pl-3 text-right font-bold">
                            PKR {Number(p.revenue || 0).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Persistent Platform Activity Audit Log */}
      <div className="bg-white rounded-xl border border-stone-200 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-800" aria-hidden="true" />
            <span>Administrative Audit Log</span>
          </h3>
          {actTotalPages > 1 && (
            <div className="flex items-center gap-2 text-xs tabular-nums">
              <button
                type="button"
                disabled={actPage <= 1}
                onClick={() => setActPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-stone-300 disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <span className="text-stone-500">
                {actPage}/{actTotalPages}
              </span>
              <button
                type="button"
                disabled={actPage >= actTotalPages}
                onClick={() => setActPage((p) => Math.min(actTotalPages, p + 1))}
                className="px-2.5 py-1 rounded border border-stone-300 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>

        {activities.length === 0 ? (
          <p className="text-xs text-stone-500">
            No administrative actions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-stone-100 text-xs">
            {activities.map((act) => (
              <div key={act.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-emerald-800 mr-2">
                    {act.action}
                  </span>
                  <strong className="text-stone-900">{act.targetLabel}</strong>
                  <div className="text-stone-600 mt-0.5">{act.details}</div>
                </div>
                <div className="text-[11px] text-stone-500 tabular-nums shrink-0">
                  {act.actorName} · {new Date(act.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
