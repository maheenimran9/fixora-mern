import React, { useState, useMemo } from 'react';

export const PeakBarChart = ({
  data = [],
  title = 'Overview',
  subtitle = 'Daily booking activity and completions',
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

  const hasAnyValues = data.some((d) => Number(d[valueKey] || 0) > 0);
  const activeItem = activeIdx >= 0 ? data[activeIdx] : null;

  return (
    <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 sm:p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0B6E4F] inline-block" />
            <span>Peak / Selected</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#CBEAD8] inline-block" />
            <span>Daily Volume</span>
          </span>
        </div>
      </div>

      {!hasAnyValues ? (
        <div className="h-52 flex items-center justify-center rounded-xl bg-[#F6F7F9] border border-[#EAECEF] text-xs text-slate-500">
          {emptyText}
        </div>
      ) : (
        <div className="relative pt-14 pb-2">
          {/* Floating White Tooltip Card */}
          {activeItem && (
            <div className="mb-3 sm:mb-0 sm:absolute sm:top-0 sm:right-2 bg-white border border-[#EAECEF] rounded-xl px-3.5 py-2.5 shadow-md text-xs z-10 flex items-center gap-4 tabular-nums">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {activeItem.label}
                </div>
                <div className="font-extrabold text-slate-900 text-sm">
                  {activeItem[valueKey] || 0} Booking{(activeItem[valueKey] || 0) === 1 ? '' : 's'}
                </div>
              </div>
              <div className="h-7 w-px bg-[#EAECEF]" />
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0B6E4F]">
                  Settled
                </div>
                <div className="font-bold text-[#0B6E4F]">
                  {activeItem[secondaryKey] || 0} · PKR{' '}
                  {Number(activeItem.revenue || 0).toLocaleString()}
                </div>
              </div>
            </div>
          )}

          {/* Chart Bars */}
          <div className="h-44 flex items-end gap-1.5 sm:gap-2.5 border-b border-[#EAECEF] pb-2">
            {data.map((day, idx) => {
              const val = Number(day[valueKey] || 0);
              const pct = val > 0 ? Math.max(14, Math.round((val / maxVal) * 100)) : 5;
              const isHighlighted = idx === activeIdx;

              return (
                <button
                  key={day.date || day.label || idx}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  className="flex-1 h-full flex flex-col items-center justify-end group cursor-pointer focus:outline-hidden"
                >
                  <div className="w-full h-full flex items-end justify-center relative">
                    <div
                      className={`w-full max-w-[30px] rounded-t-xl transition-all duration-200 relative ${
                        isHighlighted
                          ? 'bg-gradient-to-b from-[#0B6E4F] to-[#54AE8D]'
                          : 'bg-gradient-to-b from-[#CBEAD8] to-[#F1F9F4] group-hover:from-[#9FD8B9]'
                      }`}
                      style={{ height: `${pct}%` }}
                    >
                      {isHighlighted && (
                        <>
                          <span className="w-2.5 h-2.5 rounded-full bg-[#0B6E4F] ring-2 ring-white absolute -top-1 left-1/2 -translate-x-1/2" />
                          <span className="w-px h-[60%] bg-white/75 absolute top-2 left-1/2 -translate-x-1/2" />
                        </>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 pt-2">
            {data.map((day, idx) => {
              const isHighlighted = idx === activeIdx;
              return (
                <div
                  key={`lbl-${day.date || idx}`}
                  className={`flex-1 text-center text-[10px] tabular-nums truncate ${
                    isHighlighted ? 'font-bold text-[#0B6E4F]' : 'text-slate-400'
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
