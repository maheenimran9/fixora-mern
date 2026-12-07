import React, { useState, useRef } from 'react';
import { cx } from './primitives';

/* Small SVG charts, no dependencies. Single y-scale, thin marks, tooltips on hover. */
export const CHART = {
  a: '#12805C', // brand green  (primary series)
  b: '#2A73B8', // blue         (second series)
  c: '#C98A00', // turmeric     (third series)
  d: '#6A4BC2',
  e: '#139089',
  grid: '#E8EEEC',
  axis: '#8A9896'
};
export const CAT = [CHART.a, CHART.b, CHART.c, CHART.d, CHART.e, '#C2415A'];

function niceMax(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

/**
 * AreaChart: data = [{ label, a, b? }], series = [{ key, name, color }]
 * Both series share one y-scale (never dual-axis).
 */
export function AreaChart({ data = [], series = [{ key: 'a', name: 'Value', color: CHART.a }], height = 220, format = (n) => n }) {
  const [hover, setHover] = useState(null);
  const ref = useRef(null);
  const W = 640;
  const H = height;
  const pad = { l: 36, r: 10, t: 12, b: 24 };
  const max = niceMax(Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0))));
  const x = (i) => pad.l + (data.length <= 1 ? 0 : (i * (W - pad.l - pad.r)) / (data.length - 1));
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const ticks = [0, 0.5, 1].map((t) => Math.round(max * t));
  const every = Math.max(1, Math.ceil(data.length / 7));

  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}</span>
        ))}
      </div>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Trend chart" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={CHART.grid} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill={CHART.axis}>{format(t)}</text>
          </g>
        ))}
        {data.map((d, i) => i % every === 0 && (
          <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill={CHART.axis}>{d.label}</text>
        ))}
        {series.map((s, si) => {
          const pts = data.map((d, i) => `${x(i)},${y(Number(d[s.key]) || 0)}`);
          const area = `${pad.l},${y(0)} ${pts.join(' ')} ${x(data.length - 1)},${y(0)}`;
          return (
            <g key={s.key}>
              {si === 0 && <polygon points={area} fill={s.color} opacity="0.12" />}
              <polyline points={pts.join(' ')} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            </g>
          );
        })}
        {hover != null && data[hover] && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke={CHART.axis} strokeDasharray="3 3" />
            {series.map((s) => (
              <circle key={s.key} cx={x(hover)} cy={y(Number(data[hover][s.key]) || 0)} r="4" fill={s.color} stroke="#fff" strokeWidth="2" />
            ))}
          </g>
        )}
      </svg>
      {hover != null && data[hover] && (
        <div className="pointer-events-none absolute top-6 z-10 rounded-lg border border-line bg-panel px-3 py-2 text-xs shadow-md" style={{ left: `${Math.min(78, Math.max(2, (x(hover) / W) * 100 - 8))}%` }}>
          <div className="mb-1 font-semibold text-ink">{data[hover].label}</div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center gap-2 text-muted"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}: <b className="text-ink">{format(Number(data[hover][s.key]) || 0)}</b></div>
          ))}
        </div>
      )}
    </div>
  );
}

/** HBars: horizontal bars, data = [{ label, value }] */
export function HBars({ data = [], color = CHART.a, format = (n) => n, max }) {
  const top = max || Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-2.5">
      {data.map((d) => (
        <li key={d.label} className="group">
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate text-ink">{d.label}</span>
            <span className="font-semibold tabular-nums text-ink">{format(d.value)}</span>
          </div>
          <div className="h-[7px] overflow-hidden rounded-full bg-line-soft">
            <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(2, (d.value / top) * 100)}%`, background: d.color || color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Donut with centre total and a legend that always names every slice. */
export function Donut({ data = [], size = 150, centerLabel = 'Total', format = (n) => n }) {
  const [hover, setHover] = useState(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = size / 2 - 12;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label="Breakdown chart">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={CHART.grid} strokeWidth="16" />
          {total > 0 && data.map((d, i) => {
            const len = (d.value / total) * c;
            const el = (
              <circle
                key={d.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={d.color || CAT[i % CAT.length]}
                strokeWidth={hover === i ? 19 : 16}
                strokeDasharray={`${Math.max(0, len - 2)} ${c - Math.max(0, len - 2)}`}
                strokeDashoffset={-acc}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              />
            );
            acc += len;
            return el;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="font-display text-xl font-semibold">{hover != null ? format(data[hover].value) : format(total)}</div>
            <div className="text-[11px] text-muted">{hover != null ? data[hover].label : centerLabel}</div>
          </div>
        </div>
      </div>
      <ul className="min-w-[140px] flex-1 space-y-1.5 text-[13px]">
        {data.map((d, i) => (
          <li key={d.label} className={cx('flex items-center justify-between gap-3', hover === i && 'font-semibold')} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <span className="inline-flex items-center gap-2 text-ink"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: d.color || CAT[i % CAT.length] }} />{d.label}</span>
            <span className="tabular-nums text-muted">{format(d.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tiny trend line for inside a stat. */
export function Spark({ values = [], color = CHART.a, width = 90, height = 28 }) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i * width) / (values.length - 1)},${height - 3 - (v / max) * (height - 6)}`).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
