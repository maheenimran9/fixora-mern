import React, { useMemo } from 'react';
import { ClipboardCheck, CreditCard, Hourglass, Users, Briefcase, CalendarCheck2, Banknote, ArrowRight, AlertCircle } from 'lucide-react';
import { Panel, PageHeader, StatRibbon, Btn, Pill, Empty, Skeleton, DataTable, money, fmtDateTime, timeAgo, cx } from '../../ui/primitives';
import { AreaChart, HBars, Donut, CHART } from '../../ui/charts';

const STATUS_ORDER = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled', 'Rejected'];
const STATUS_COLOR = {
  Requested: '#F2B01E',
  Accepted: '#2A73B8',
  'On the way': '#6A4BC2',
  'In Progress': '#139089',
  Completed: '#12805C',
  Cancelled: '#C2415A',
  Rejected: '#8D2640'
};

export const AdminOverviewTab = ({ overview, isLoading, error, onRetry, onNavigateTab, adminName }) => {
  const stats = overview?.stats || {};
  const charts = overview?.charts || {};
  const recent = overview?.recent || {};

  const trend = useMemo(
    () => (charts.bookingTrends || []).map((d) => ({ label: d.label, a: d.bookings, b: d.completed })),
    [charts.bookingTrends]
  );
  const statusRows = useMemo(() => {
    const map = new Map((charts.statusDistribution || []).map((s) => [s.status, s.count]));
    return STATUS_ORDER.map((s) => ({ status: s, count: map.get(s) || 0 }));
  }, [charts.statusDistribution]);
  const totalStatus = statusRows.reduce((s, r) => s + r.count, 0);

  const unpaid = (recent.recentBookings || []).filter((b) => b.paymentStatus !== 'Paid' && ['Requested', 'Accepted', 'On the way', 'In Progress'].includes(b.status));
  const pendingApps = (recent.recentProviderApps || []).filter((p) => p.approvalStatus === 'Pending' || p.verificationStage === 'PENDING');

  if (error && !overview) {
    return (
      <Panel>
        <Empty icon={AlertCircle} title="Could not load the overview" hint={error} action={<Btn variant="primary" onClick={onRetry}>Try again</Btn>} />
      </Panel>
    );
  }

  const attention = [
    {
      key: 'apps',
      icon: ClipboardCheck,
      count: stats.pendingProviders || 0,
      title: 'Provider applications to review',
      hint: pendingApps[0] ? `Latest: ${pendingApps[0].businessName || pendingApps[0].name}` : 'Open the queue to check documents.',
      action: 'Review',
      tab: 'applications'
    },
    {
      key: 'requested',
      icon: Hourglass,
      count: stats.requestedBookings || 0,
      title: 'Requests waiting for a provider',
      hint: 'Customers are waiting for an answer.',
      action: 'Open bookings',
      tab: 'bookings'
    },
    {
      key: 'unpaid',
      icon: CreditCard,
      count: unpaid.length,
      title: 'Active bookings not paid yet',
      hint: unpaid[0] ? `${unpaid[0].trackingId} · ${unpaid[0].customerName}` : 'All active bookings are paid.',
      action: 'Open bookings',
      tab: 'bookings'
    }
  ];
  const open = attention.filter((a) => a.count > 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Welcome back, ${adminName || 'Admin'}`}
        subtitle="Here is what needs you today, then how the marketplace is moving."
      />

      {isLoading ? (
        <Skeleton className="h-24" />
      ) : (
        <StatRibbon
          items={[
            { label: 'Bookings', value: stats.totalBookings ?? 0, icon: CalendarCheck2, hint: `${stats.activeBookings ?? 0} active now` },
            { label: 'Completed', value: stats.completedBookings ?? 0, icon: CalendarCheck2, hint: `${stats.cancelledBookings ?? 0} cancelled` },
            { label: 'Verified providers', value: stats.approvedProviders ?? 0, icon: Briefcase, hint: `of ${stats.providers ?? 0} registered` },
            { label: 'Customers', value: stats.customers ?? 0, icon: Users, hint: `${stats.suspendedUsers ?? 0} suspended` },
            { label: 'Wallet revenue', value: money(stats.simulatedRevenue), icon: Banknote, tone: 'good', hint: 'Paid through Sahulat Wallet' }
          ]}
        />
      )}

      <Panel title="Needs attention" subtitle={open.length ? 'Start here.' : undefined}>
        {open.length === 0 ? (
          <Empty icon={ClipboardCheck} title="Nothing is waiting on you" hint="New applications, unanswered requests and unpaid bookings will show up here." />
        ) : (
          <ul className="divide-y divide-line-soft">
            {open.map((a) => (
              <li key={a.key} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sun-50 text-sun-600"><a.icon size={19} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold"><span className="mr-2 rounded-md bg-sun px-1.5 py-0.5 font-display text-[12px] font-bold text-deep">{a.count}</span>{a.title}</div>
                  <div className="truncate text-[13px] text-muted">{a.hint}</div>
                </div>
                <Btn size="sm" variant="dark" icon={ArrowRight} onClick={() => onNavigateTab(a.tab)}>{a.action}</Btn>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Booking pipeline" subtitle="Every booking by where it is right now.">
        {totalStatus === 0 ? (
          <Empty title="No bookings yet" hint="The pipeline fills in as customers book." />
        ) : (
          <>
            <div className="flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Bookings by status">
              {statusRows.filter((r) => r.count > 0).map((r) => (
                <div key={r.status} title={`${r.status}: ${r.count}`} style={{ flex: r.count, background: STATUS_COLOR[r.status] }} />
              ))}
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-4 lg:grid-cols-7">
              {statusRows.map((r) => (
                <li key={r.status} className={cx('text-sm', r.count === 0 && 'opacity-55')}>
                  <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: STATUS_COLOR[r.status] }} /><span className="text-muted">{r.status}</span></div>
                  <div className="mt-0.5 font-display text-xl font-semibold">{r.count}</div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Last 14 days" subtitle="Bookings requested and bookings completed, same scale.">
          {trend.length === 0 || trend.every((d) => !d.a && !d.b) ? (
            <Empty title="No bookings in the last 14 days" hint="The trend line appears when bookings come in." />
          ) : (
            <AreaChart data={trend} series={[{ key: 'a', name: 'Requested', color: CHART.a }, { key: 'b', name: 'Completed', color: CHART.b }]} />
          )}
        </Panel>
        <Panel title="Revenue by service" subtitle="Completed and paid, in rupees.">
          {(charts.bookingsByCategory || []).length === 0 ? <Empty title="No revenue yet" /> : (
            <HBars data={charts.bookingsByCategory.map((c) => ({ label: c.category, value: c.revenue || 0 }))} format={money} />
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Where bookings come from" subtitle="By area.">
          {(charts.bookingsByArea || []).length === 0 ? <Empty title="No area data yet" /> : (
            <HBars data={charts.bookingsByArea.map((a) => ({ label: a.area, value: a.count }))} color={CHART.b} />
          )}
        </Panel>
        <Panel title="Top providers" subtitle="By completed jobs." flush>
          <DataTable
            dense
            minWidth={380}
            rows={(charts.providerPerformance || []).slice(0, 5)}
            rowKey={(p) => p.providerId}
            empty={<Empty title="No provider activity yet" />}
            columns={[
              { key: 'name', label: 'Provider', render: (p) => <div><div className="font-semibold">{p.businessName || p.name}</div><div className="text-xs text-muted">{p.serviceCategory}</div></div> },
              { key: 'completedBookings', label: 'Done', align: 'right' },
              { key: 'revenue', label: 'Revenue', align: 'right', render: (p) => money(p.revenue) }
            ]}
          />
        </Panel>
      </div>

      <Panel title="Latest bookings" action={<Btn size="sm" onClick={() => onNavigateTab('bookings')}>See all</Btn>} flush>
        <DataTable
          rows={(recent.recentBookings || []).slice(0, 6)}
          empty={<Empty title="No bookings yet" />}
          columns={[
            { key: 'trackingId', label: 'Booking', render: (b) => <span className="font-mono text-[12px] font-semibold text-brand-700">{b.trackingId}</span> },
            { key: 'serviceTitle', label: 'Service', render: (b) => <div><div className="font-semibold">{b.serviceTitle}</div><div className="text-xs text-muted">{b.customerName} → {b.providerBusinessName || b.providerName}</div></div> },
            { key: 'status', label: 'Status', render: (b) => <Pill status={b.status} /> },
            { key: 'paymentStatus', label: 'Payment', render: (b) => <Pill status={b.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid'} /> },
            { key: 'estimatedPrice', label: 'Amount', align: 'right', render: (b) => money(b.estimatedPrice) },
            { key: 'createdAt', label: 'When', render: (b) => <span className="text-muted">{timeAgo(b.createdAt)}</span> }
          ]}
        />
      </Panel>
    </div>
  );
};
