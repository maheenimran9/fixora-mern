import React, { useState, useMemo } from 'react';

export const PeakBarChart = ({
  data = [],
  title = 'Booking Activity',
  subtitle = 'Daily booking volume and wallet settlements',
  valueKey = 'bookings',
  secondaryKey = 'completed',
  emptyText = 'No activity recorded yet.'
}) => {
  const defaultPeakIndex = useMemo(() => {
    if (!data.length) return -1;
    let bestIdx = data.length - 1;
    let bestVal = -1;
    data.forEach((d, idx) => {
      const val = Number(d[valueKey] || 0);
      if (val >= bestVal) {
        bestVal = val;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [data, valueKey]);

  const [hoveredIdx, setHoveredIdx] = useState(null);
  const activeIdx = hoveredIdx !== null ? hoveredIdx : defaultPeakIndex;

  const maxVal = useMemo(
    () => Math.max(1, ...data.map((d) => Number(d[valueKey] || 0))),
    [data, valueKey]
  );

  const avgVal = useMemo(() => {
    if (!data.length) return 0;
    const sum = data.reduce((acc, d) => acc + Number(d[valueKey] || 0), 0);
    return (sum / data.length).toFixed(1);
  }, [data, valueKey]);

  const hasAnyValues = data.some((d) => Number(d[valueKey] || 0) > 0);
  const activeItem = activeIdx >= 0 ? data[activeIdx] : null;

  return (
    <div className="bg-white rounded-2xl border border-[#e6eae8] p-5 sm:p-6 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 font-heading">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {subtitle} · <span className="tabular-nums font-medium text-slate-700">Avg {avgVal}/day</span>
          </p>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#185c37] inline-block" />
            <span>Peak</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-700 inline-block" />
            <span>Active</span>
          </span>
        </div>
      </div>

      {!hasAnyValues ? (
        <div className="h-52 flex items-center justify-center rounded-xl bg-[#f4f6f5] border border-[#e6eae8] text-xs text-slate-500">
          {emptyText}
        </div>
      ) : (
        <div className="relative pt-12 pb-1">
          {activeItem && (
            <div className="mb-3 sm:mb-0 sm:absolute sm:top-0 sm:right-0 bg-[#f4f6f5] border border-[#e6eae8] rounded-xl px-3 py-1.5 text-xs z-10 flex items-center gap-3 tabular-nums">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mr-1.5">
                  {activeItem.label}
                </span>
                <span className="font-bold text-slate-900">
                  {activeItem[valueKey] || 0} job{(activeItem[valueKey] || 0) === 1 ? '' : 's'}
                </span>
              </div>
              <span className="h-3.5 w-px bg-[#d6ddd9]" />
              <div className="font-semibold text-[#185c37]">
                {activeItem[secondaryKey] || 0} done · Rs.{' '}
                {Number(activeItem.revenue || 0).toLocaleString()}
              </div>
            </div>
          )}

          {/* SkillSphere Vertical Capsule Bars */}
          <div className="h-44 flex items-end gap-2 sm:gap-3 border-b border-[#e6eae8] pb-3">
            {data.map((day, idx) => {
              const val = Number(day[valueKey] || 0);
              const pct = val > 0 ? Math.max(18, Math.round((val / maxVal) * 100)) : 12;
              const isHighlighted = idx === activeIdx && val > 0;

              return (
                <button
                  key={day.date || day.label || idx}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  className="flex-1 h-full flex flex-col items-center justify-end group cursor-pointer focus:outline-hidden"
                >
                  <div className="w-full h-full flex flex-col items-center justify-end relative">
                    {isHighlighted && (
                      <span className="mb-1.5 px-2 py-0.5 rounded-md bg-[#185c37] text-white text-[10px] font-bold tabular-nums shadow-xs">
                        {val}
                      </span>
                    )}
                    <div
                      className={`w-full max-w-[26px] rounded-full transition-all duration-200 ${
                        val === 0
                          ? 'bg-[#e6eae8]'
                          : isHighlighted
                            ? 'bg-gradient-to-b from-[#12472b] via-[#185c37] to-[#4fa875]'
                            : 'bg-gradient-to-b from-[#2f353b] to-[#646d75] group-hover:from-[#185c37] group-hover:to-[#2e7d52]'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 pt-2.5">
            {data.map((day, idx) => {
              const isHighlighted = idx === activeIdx;
              return (
                <div
                  key={`lbl-${day.date || idx}`}
                  className={`flex-1 text-center text-[10px] tabular-nums truncate ${
                    isHighlighted ? 'font-bold text-[#185c37]' : 'font-medium text-slate-500'
                  }`}
                >
                  {day.label}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
