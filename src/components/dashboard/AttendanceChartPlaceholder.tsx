import { useState } from 'react';
import { BarChart3, LineChart } from 'lucide-react';

export type RangeKey = '7d' | '30d' | 'sem';
type ChartMode = 'bar' | 'line';

export interface AttendanceSeriesPoint {
  label: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
}

interface AttendanceChartPlaceholderProps {
  title: string;
  subtitle: string;
  data?: AttendanceSeriesPoint[] | null;
  onRangeChange?: (range: RangeKey) => void;
}

const EMPTY_X_LABELS: Record<RangeKey, string[]> = {
  '7d': ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
  '30d': ['Mgg 1', 'Mgg 2', 'Mgg 3', 'Mgg 4'],
  sem: ['Bul 1', 'Bul 2', 'Bul 3', 'Bul 4', 'Bul 5', 'Bul 6'],
};

const Y_TICKS = ['100%', '75%', '50%', '25%', '0%'];

export function AttendanceChartPlaceholder({
  title,
  subtitle,
  data = null,
  onRangeChange,
}: AttendanceChartPlaceholderProps) {
  const [range, setRange] = useState<RangeKey>('7d');
  const [mode, setMode] = useState<ChartMode>('bar');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const hasLiveData = Boolean(
    data &&
      data.length > 0 &&
      data.some((pt) => pt.hadir + pt.izin + pt.sakit + pt.alpa > 0)
  );

  const handleRange = (next: RangeKey) => {
    setRange(next);
    setHoveredIdx(null);
    onRangeChange?.(next);
  };

  const labels = hasLiveData && data ? data.map((d) => d.label) : EMPTY_X_LABELS[range];

  const getRate = (pt: AttendanceSeriesPoint) => {
    const total = pt.hadir + pt.izin + pt.sakit + pt.alpa;
    return total > 0 ? Math.round((pt.hadir / total) * 100) : 0;
  };

  const hoveredPoint = hasLiveData && data && hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <section className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 sm:p-6 flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#17231E]">{title}</h2>
          <p className="text-xs text-[#52615A] mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className="inline-flex items-center p-0.5 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg"
            role="tablist"
            aria-label="Rentang waktu grafik"
          >
            {(
              [
                { id: '7d', label: '7 Hari' },
                { id: '30d', label: '30 Hari' },
                { id: 'sem', label: 'Semester' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={range === opt.id}
                onClick={() => handleRange(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  range === opt.id
                    ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                    : 'text-[#52615A] hover:text-[#17231E]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-0.5 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg">
            <button
              type="button"
              onClick={() => setMode('bar')}
              aria-label="Tampilan grafik batang"
              aria-pressed={mode === 'bar'}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                mode === 'bar'
                  ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                  : 'text-[#52615A] hover:text-[#17231E]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMode('line')}
              aria-label="Tampilan grafik garis"
              aria-pressed={mode === 'line'}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                mode === 'line'
                  ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                  : 'text-[#52615A] hover:text-[#17231E]'
              }`}
            >
              <LineChart className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Live Tooltip Detail Line */}
      {hoveredPoint && (
        <div className="mt-3 text-xs text-[#17231E] flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
          <span className="font-sans font-semibold text-[#0D5C46]">{hoveredPoint.label}</span>
          <span>Hadir: {hoveredPoint.hadir}</span>
          <span>Izin: {hoveredPoint.izin}</span>
          <span>Sakit: {hoveredPoint.sakit}</span>
          <span>Alpa: {hoveredPoint.alpa}</span>
          <span className="text-[#8C6D2E]">({getRate(hoveredPoint)}%)</span>
        </div>
      )}

      {/* Chart Canvas */}
      <div className="relative mt-5 h-60 flex">
        <div className="flex flex-col justify-between pr-3 pb-7 text-[11px] font-mono tabular-nums text-[#78867F] text-right w-11 shrink-0 select-none">
          {Y_TICKS.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>

        <div className="relative flex-1 flex flex-col">
          <div className="relative flex-1 flex flex-col justify-between border-b border-l border-[#E4DFD3]">
            {Y_TICKS.slice(0, -1).map((tick) => (
              <div
                key={tick}
                className="w-full border-t border-dashed border-[#E4DFD3]/85 first:border-t"
              />
            ))}

            {hasLiveData && data ? (
              mode === 'bar' ? (
                <div className="absolute inset-0 flex items-end justify-around gap-2 px-3 pt-2">
                  {data.map((pt, idx) => {
                    const total = pt.hadir + pt.izin + pt.sakit + pt.alpa;
                    const hPct = total > 0 ? (pt.hadir / total) * 100 : 0;
                    const iPct = total > 0 ? (pt.izin / total) * 100 : 0;
                    const sPct = total > 0 ? (pt.sakit / total) * 100 : 0;
                    const aPct = total > 0 ? (pt.alpa / total) * 100 : 0;
                    return (
                      <div
                        key={pt.label}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="flex-1 max-w-[44px] h-full flex flex-col justify-end rounded-t-sm overflow-hidden cursor-pointer transition-opacity hover:opacity-85"
                        title={`${pt.label}: Hadir ${pt.hadir}, Izin ${pt.izin}, Sakit ${pt.sakit}, Alpa ${pt.alpa}`}
                      >
                        {total > 0 && (
                          <>
                            <div style={{ height: `${aPct}%` }} className="bg-[#B85C4F] w-full" />
                            <div style={{ height: `${sPct}%` }} className="bg-[#5D8A78] w-full" />
                            <div style={{ height: `${iPct}%` }} className="bg-[#C4A15A] w-full" />
                            <div style={{ height: `${hPct}%` }} className="bg-[#0D5C46] w-full" />
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full overflow-visible"
                  aria-label="Grafik garis persentase kehadiran"
                >
                  <polyline
                    fill="none"
                    stroke="#0D5C46"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    points={data
                      .map((pt, idx) => {
                        const x =
                          data.length > 1 ? (idx / (data.length - 1)) * 96 + 2 : 50;
                        const y = 100 - getRate(pt);
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                  {data.map((pt, idx) => {
                    const x =
                      data.length > 1 ? (idx / (data.length - 1)) * 96 + 2 : 50;
                    const y = 100 - getRate(pt);
                    return (
                      <circle
                        key={pt.label}
                        cx={x}
                        cy={y}
                        r="2.4"
                        fill="#0D5C46"
                        stroke="#FAF8F3"
                        strokeWidth="1"
                        vectorEffect="non-scaling-stroke"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="cursor-pointer"
                      />
                    );
                  })}
                </svg>
              )
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center bg-[#FAF8F3]/60 backdrop-blur-[1px]">
                <div className="w-10 h-10 rounded-full bg-[#F2EFE7] border border-[#E4DFD3] flex items-center justify-center text-[#0D5C46] mb-3">
                  {mode === 'bar' ? (
                    <BarChart3 className="w-5 h-5" strokeWidth={1.6} />
                  ) : (
                    <LineChart className="w-5 h-5" strokeWidth={1.6} />
                  )}
                </div>
                <p className="text-sm font-semibold text-[#17231E]">
                  Data grafik belum tersedia
                </p>
                <p className="text-xs text-[#52615A] mt-1 max-w-xs leading-relaxed">
                  Grafik {mode === 'bar' ? 'batang' : 'garis'} untuk rentang{' '}
                  {range === '7d'
                    ? '7 hari terakhir'
                    : range === '30d'
                      ? '30 hari terakhir'
                      : 'semester berjalan'}{' '}
                  akan terisi otomatis dari catatan absensi nyata pada database.
                </p>
              </div>
            )}
          </div>

          <div className="h-7 flex items-center justify-between px-3 text-[11px] font-mono tabular-nums text-[#78867F] select-none">
            {labels.map((label) => (
              <span key={label} className="truncate">
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 pt-3.5 border-t border-[#E4DFD3] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#52615A]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#0D5C46]" aria-hidden="true" />
          Hadir
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#C4A15A]" aria-hidden="true" />
          Izin
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#5D8A78]" aria-hidden="true" />
          Sakit
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#B85C4F]" aria-hidden="true" />
          Alpa
        </span>
      </div>
    </section>
  );
}
