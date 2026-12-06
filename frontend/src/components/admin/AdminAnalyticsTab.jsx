import React from 'react';
import { TrendingUp, Award, Layers, CheckCircle2 } from 'lucide-react';
import { PeakBarChart } from '../dashboard/PeakBarChart';

export const AdminAnalyticsTab = ({ overview, isLoading }) => {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-64 rounded-2xl bg-white border border-[#EAECEF] animate-pulse" />
        ))}
      </div>
    );
  }

  const stats = overview?.stats || {};
  const trends = overview?.charts?.bookingTrends || [];
  const byCategory = overview?.charts?.bookingsByCategory || [];
  const statusDist = overview?.charts?.statusDistribution || [];
  const providerPerf = overview?.charts?.providerPerformance || [];

  const maxCat = Math.max(1, ...byCategory.map((c) => c.count || 0));
  const totalDist = Math.max(
    1,
    statusDist.reduce((sum, s) => sum + (s.count || 0), 0)
  );
  const completionRate =
    stats.totalBookings > 0
      ? Math.round((stats.completedBookings / stats.totalBookings) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Analytics Highlight Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
            <span>Completion Rate</span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">{completionRate}%</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats.completedBookings || 0} of {stats.totalBookings || 0} bookings completed
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
            <span>Active Pipeline</span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {stats.activeBookings || 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats.requestedBookings || 0} awaiting provider acceptance
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
            <span>Live Catalog Coverage</span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {stats.activeServices || 0} Services
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Across {stats.activeCategories || 0} active categories
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
            <span>Simulated Settlements</span>
          </div>
          <div className="text-2xl font-extrabold text-[#0B6E4F] mt-2">
            PKR {Number(stats.simulatedRevenue || 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Settled automatically on completion
          </div>
        </div>
      </div>

      {/* Primary Chart */}
      <PeakBarChart
        data={trends}
        title="14-Day Marketplace Booking & Settlement Velocity"
        subtitle="Hover any bar to inspect daily booking requests and settled revenue"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Popular Service Categories */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Popular Service Categories</h3>
          <p className="text-xs text-slate-500 mb-4">
            Booking demand and completed value per service category
          </p>

          {byCategory.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center bg-[#F6F7F9] rounded-xl">
              No category bookings recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {byCategory.map((item) => {
                const widthPct = Math.max(8, Math.round((item.count / maxCat) * 100));
                return (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-semibold text-slate-800">{item.category}</span>
                      <span className="text-slate-600">
                        <strong className="text-slate-900">{item.count}</strong> bookings · PKR{' '}
                        {Number(item.revenue || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#F6F7F9] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0B6E4F] rounded-full"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Status Distribution & Provider Performance */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">Bookings by Status</h3>
            <p className="text-xs text-slate-500 mb-3">
              Real-time lifecycle distribution across all marketplace orders
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
              {statusDist.map((st) => (
                <div
                  key={st.status}
                  className="p-3 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]"
                >
                  <div className="text-[11px] text-slate-500">{st.status}</div>
                  <div className="font-extrabold text-slate-900 text-base mt-0.5">
                    {st.count}{' '}
                    <span className="text-[11px] font-normal text-slate-400">
                      ({Math.round((st.count / totalDist) * 100)}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EAECEF]">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Top Provider Performance</h3>
            {providerPerf.length === 0 ? (
              <p className="text-xs text-slate-500">No provider activity yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs tabular-nums">
                {providerPerf.map((p) => (
                  <div key={p.providerId} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">{p.businessName}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {p.serviceCategory} · {p.city}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold text-[#0B6E4F]">
                        {p.completedBookings}/{p.totalBookings} completed
                      </div>
                      <div className="text-[11px] text-slate-500">
                        PKR {Number(p.revenue || 0).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
