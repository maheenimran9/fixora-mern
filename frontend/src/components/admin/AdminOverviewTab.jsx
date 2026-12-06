import React from 'react';
import {
  Users,
  Briefcase,
  ShieldCheck,
  Clock,
  CalendarCheck2,
  CheckCircle2,
  ArrowUpRight,
  Layers,
  Activity,
  Wallet
} from 'lucide-react';
import { PeakBarChart } from '../dashboard/PeakBarChart';

export const AdminOverviewTab = ({
  overview,
  isLoading,
  error,
  onRetry,
  onNavigateTab
}) => {
  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-[#EAECEF] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 h-72 rounded-2xl bg-white border border-[#EAECEF] animate-pulse" />
          <div className="lg:col-span-5 h-72 rounded-2xl bg-white border border-[#EAECEF] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-6 flex items-center justify-between gap-4">
        <p className="text-xs font-medium text-rose-800">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 rounded-xl bg-[#0B6E4F] text-white text-xs font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const stats = overview?.stats || {};
  const trends = overview?.charts?.bookingTrends || [];
  const byCategory = overview?.charts?.bookingsByCategory || [];
  const statusDist = overview?.charts?.statusDistribution || [];
  const providerPerf = overview?.charts?.providerPerformance || [];
  const recentBookings = overview?.recent?.recentBookings || [];
  const recentApps = overview?.recent?.recentProviderApps || [];
  const recentActivities = overview?.recent?.recentActivities || [];
  const latestTransactions = overview?.recent?.latestTransactions || [];

  const maxCategory = Math.max(1, ...byCategory.map((c) => c.count || 0));
  const totalBookingsForDist = Math.max(
    1,
    statusDist.reduce((sum, s) => sum + (s.count || 0), 0)
  );

  const kpiCards = [
    {
      label: 'Total Customers',
      value: stats.customers ?? 0,
      sub: `${stats.suspendedUsers || 0} suspended`,
      icon: Users,
      tab: 'customers',
      highlight: false
    },
    {
      label: 'Total Providers',
      value: stats.providers ?? 0,
      sub: `${stats.rejectedProviders || 0} rejected`,
      icon: Briefcase,
      tab: 'providers',
      highlight: false
    },
    {
      label: 'Verified Providers',
      value: stats.approvedProviders ?? 0,
      sub: 'Approved partners',
      icon: ShieldCheck,
      tab: 'providers',
      highlight: true
    },
    {
      label: 'Pending Applications',
      value: stats.pendingProviders ?? 0,
      sub: 'Awaiting review',
      icon: Clock,
      tab: 'applications',
      highlight: (stats.pendingProviders ?? 0) > 0
    },
    {
      label: 'Total Bookings',
      value: stats.totalBookings ?? 0,
      sub: `${stats.activeBookings ?? 0} active now`,
      icon: CalendarCheck2,
      tab: 'bookings',
      highlight: false
    },
    {
      label: 'Completed Bookings',
      value: stats.completedBookings ?? 0,
      sub: `PKR ${Number(stats.simulatedRevenue || 0).toLocaleString()}`,
      icon: CheckCircle2,
      tab: 'transactions',
      highlight: true
    }
  ];

  return (
    <div className="space-y-6">
      {/* 6 Marketplace KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const IconComp = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateTab(card.tab)}
              className="text-left bg-white rounded-2xl border border-[#EAECEF] p-4 sm:p-5 hover:border-[#CBEAD8] transition-colors cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#EBF7F0] text-[#0B6E4F] flex items-center justify-center shrink-0">
                  <IconComp className="w-4 h-4" aria-hidden="true" />
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0B6E4F]" />
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-3 truncate">
                {card.label}
              </div>
              <div
                className={`text-2xl font-extrabold mt-1 tracking-tight tabular-nums ${
                  card.highlight ? 'text-[#0B6E4F]' : 'text-slate-900'
                }`}
              >
                {card.value}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 truncate tabular-nums">
                {card.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Analytics Row: Booking Trends + Status & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <PeakBarChart
            data={trends}
            title="Booking Trends"
            subtitle="14-day live booking requests vs completed settlements"
          />
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Popular Service Categories</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live breakdown across Sahulat service lines
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
            >
              Details
            </button>
          </div>

          {byCategory.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 bg-[#F6F7F9] rounded-xl border border-[#EAECEF]">
              No category bookings recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {byCategory.slice(0, 4).map((item) => {
                const widthPct = Math.max(8, Math.round((item.count / maxCategory) * 100));
                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 truncate pr-2">
                        {item.category}
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums shrink-0">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#F6F7F9] rounded-full overflow-hidden">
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

          <div className="pt-4 border-t border-[#EAECEF]">
            <div className="text-xs font-bold text-slate-800 mb-2.5">Bookings by Status</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs tabular-nums">
              {statusDist.map((st) => (
                <div key={st.status} className="flex items-center justify-between">
                  <span className="text-slate-600">{st.status}</span>
                  <span className="font-bold text-slate-900">
                    {st.count}{' '}
                    <span className="text-slate-400 font-normal">
                      ({Math.round((st.count / totalBookingsForDist) * 100)}%)
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Lower Panels: Recent Bookings, Pending Provider Applications, Activity, Latest Transactions, Provider Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Bookings */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
              <span>Recent Bookings</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('bookings')}
              className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
            >
              Manage all
            </button>
          </div>
          {recentBookings.length === 0 ? (
            <p className="text-xs text-slate-500">No bookings placed yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentBookings.slice(0, 5).map((b) => (
                <div key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      <span className="font-mono text-[#0B6E4F] mr-1.5">{b.trackingId}</span>
                      {b.serviceTitle}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {b.customerName} → {b.providerBusinessName || b.providerName}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-[#EBF7F0] text-[#0B6E4F] text-[11px] font-bold shrink-0">
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pending Provider Applications */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
              <span>Pending Provider Applications</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('applications')}
              className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
            >
              Review queue
            </button>
          </div>
          {recentApps.length === 0 ? (
            <p className="text-xs text-slate-500">No provider applications yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentApps.slice(0, 5).map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {p.businessName || p.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {p.serviceCategory} · {p.city}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
                      p.approvalStatus === 'Approved'
                        ? 'bg-[#EBF7F0] text-[#0B6E4F]'
                        : p.approvalStatus === 'Rejected'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {p.approvalStatus}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Latest Transactions */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
              <span>Latest Transactions</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('transactions')}
              className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
            >
              Ledger
            </button>
          </div>
          {latestTransactions.length === 0 ? (
            <p className="text-xs text-slate-500">
              Completed bookings automatically settle simulated wallet records here.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 tabular-nums">
              {latestTransactions.slice(0, 5).map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {t.serviceTitle}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      {t.trackingId} · {t.receiptNumber}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-[#0B6E4F]">
                      PKR {Number(t.amount || 0).toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-400">{t.paymentStatus}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Provider Performance */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
              <span>Provider Performance</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('providers')}
              className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
            >
              Directory
            </button>
          </div>
          {providerPerf.length === 0 ? (
            <p className="text-xs text-slate-500">No active provider stats yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 tabular-nums">
              {providerPerf.slice(0, 5).map((p) => (
                <div key={p.providerId} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {p.businessName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {p.serviceCategory} · {p.city}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-slate-900">
                      {p.completedBookings} done
                    </div>
                    <div className="text-[10px] text-[#0B6E4F]">
                      PKR {Number(p.revenue || 0).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Platform Activity */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
              <span>Recent Platform Activity</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="text-xs font-semibold text-[#0B6E4F] hover:underline cursor-pointer"
            >
              Audit log
            </button>
          </div>
          {recentActivities.length === 0 ? (
            <p className="text-xs text-slate-500">
              Admin actions (approvals, suspensions, QR actions) are logged here.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivities.slice(0, 5).map((act) => (
                <div key={act.id} className="py-2.5">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {act.targetLabel || act.action}
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-1">{act.details}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                    {act.actorName} · {new Date(act.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
