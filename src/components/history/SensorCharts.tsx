import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { downsampleLogs } from '../../domain/csvExport';
import { calculateTankLevel } from '../../domain/tankCalculations';
import type { SensorLog, SystemConfig } from '../../types/monitoring';
import { formatAxisTimeWib } from '../../utils/dateFormatting';

type ChartTab = 'solid' | 'npk' | 'liquid' | 'tank' | 'power';

interface ChartPoint {
  label: string;
  moisture: number;
  temperature: number;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  ph: number;
  tds: number;
  tankPercent: number;
  tankLiters: number;
  powerW: number;
  voltageV: number;
}

interface CustomDotProps {
  cx?: number;
  cy?: number;
  index?: number;
  payload?: ChartPoint;
}

export interface SensorChartsProps {
  logs: SensorLog[];
  config: SystemConfig;
  loading?: boolean;
}

const CHART_TABS: Array<{ id: ChartTab; label: string; title: string }> = [
  {
    id: 'solid',
    label: 'Pupuk Padat (Lembap & Suhu)',
    title: 'Tren Kelembapan & Suhu Media Pupuk Padat terhadap Ambang Batas',
  },
  {
    id: 'npk',
    label: 'Nutrisi NPK (Padat)',
    title: 'Perkembangan Kadar Nitrogen (N), Fosfor (P), dan Kalium (K) Pupuk Padat',
  },
  {
    id: 'liquid',
    label: 'Pupuk Cair (pH & TDS)',
    title: 'Stabilitas pH & Kepekatan Nutrisi (TDS) Larutan Pupuk Cair',
  },
  {
    id: 'tank',
    label: 'Level Tangki (%)',
    title: 'Dinamika Level Cairan Tangki JSN-SR04T terhadap Batas Aman 15%-95%',
  },
  {
    id: 'power',
    label: 'Daya Listrik (W)',
    title: 'Konsumsi Daya Aktif Sistem Fermentasi (PZEM-004T)',
  },
];

function formatAxisTime(ts: number, includeSeconds: boolean): string {
  if (!Number.isFinite(ts)) return '-';
  if (!includeSeconds) {
    return formatAxisTimeWib(ts);
  }
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(ts));
}

function renderAnomalyDot(
  props: CustomDotProps,
  isAnomaly: boolean,
  normalFill: string,
) {
  const { cx, cy, index } = props;
  if (typeof cx !== 'number' || typeof cy !== 'number') {
    return <g key={`empty-${index ?? 'dot'}`} />;
  }

  if (isAnomaly) {
    return (
      <circle
        key={`anomaly-${index ?? cx}`}
        cx={cx}
        cy={cy}
        r={4.5}
        fill="#F59E0B"
        stroke="#78350F"
        strokeWidth={1.5}
      />
    );
  }

  return (
    <circle
      key={`pt-${index ?? cx}`}
      cx={cx}
      cy={cy}
      r={2}
      fill={normalFill}
      stroke="none"
    />
  );
}

export function SensorCharts({ logs, config, loading = false }: SensorChartsProps) {
  const [tab, setTab] = useState<ChartTab>('solid');
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const chartData = useMemo<ChartPoint[]>(() => {
    const sampled = downsampleLogs(logs, 300);
    const spanMs =
      sampled.length >= 2
        ? sampled[sampled.length - 1].timestamp - sampled[0].timestamp
        : 0;
    const includeSeconds = spanMs <= 60 * 60 * 1000;
    return sampled.map((log) => {
      const tank = calculateTankLevel(log.liquid.distanceCm, config);
      return {
        label: formatAxisTime(log.timestamp, includeSeconds),
        moisture: log.solid.moisture,
        temperature: log.solid.temperature,
        nitrogen: log.solid.nitrogen,
        phosphorus: log.solid.phosphorus,
        potassium: log.solid.potassium,
        ph: log.liquid.ph,
        tds: log.liquid.tds,
        tankPercent: tank.levelPercent,
        tankLiters: tank.volumeLiters,
        powerW: log.power.powerW,
        voltageV: log.power.voltageV,
      };
    });
  }, [logs, config]);

  const anomalySummary = useMemo(() => {
    const lowMoistCount = logs.filter((l) => l.solid.moisture < config.moistureThreshold).length;
    const outPhCount = logs.filter(
      (l) => l.liquid.ph < config.phMin || l.liquid.ph > config.phMax,
    ).length;
    return { lowMoistCount, outPhCount };
  }, [logs, config]);

  const activeTabMeta = CHART_TABS.find((t) => t.id === tab) ?? CHART_TABS[0];

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % CHART_TABS.length;
    else if (e.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + CHART_TABS.length) % CHART_TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = CHART_TABS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      const nextTab = CHART_TABS[nextIndex];
      setTab(nextTab.id);
      tabRefs.current[nextTab.id]?.focus();
    }
  };

  return (
    <section className="pro-card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold text-[#0F1F16]">{activeTabMeta.title}</h2>
        {(anomalySummary.lowMoistCount > 0 || anomalySummary.outPhCount > 0) && !loading && (
          <div className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-950">
            Anomali terdeteksi: {anomalySummary.lowMoistCount}x kelembapan &lt;{' '}
            {config.moistureThreshold}% · {anomalySummary.outPhCount}x pH di luar{' '}
            {config.phMin.toFixed(1)}-{config.phMax.toFixed(1)}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Kategori grafik sensor">
        {CHART_TABS.map((item, idx) => {
          const isSelected = tab === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[item.id] = el;
              }}
              id={`chart-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls="sensor-chart-panel"
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setTab(item.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-bold transition-colors ${
                isSelected
                  ? 'border-brand-700 bg-brand-700 text-white shadow-sm'
                  : 'border-surface-input bg-white text-slate-700 hover:bg-surface-canvas active:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div
          id="sensor-chart-panel"
          role="tabpanel"
          aria-labelledby={`chart-tab-${tab}`}
          className="mt-4 flex h-64 items-center justify-center rounded-xl border border-surface-border bg-surface-canvas text-sm font-semibold text-slate-700"
        >
          Memuat data grafik Log Sensor...
        </div>
      ) : chartData.length === 0 ? (
        <div
          id="sensor-chart-panel"
          role="tabpanel"
          aria-labelledby={`chart-tab-${tab}`}
          className="mt-4 flex h-64 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-surface-input bg-surface-canvas px-4 text-center"
        >
          <p className="text-sm font-semibold text-slate-700">
            Tidak ada data grafik untuk rentang yang dipilih.
          </p>
          <p className="text-xs text-slate-600">
            Pilih Batch Produksi lain atau perluas Rentang Tanggal pada panel filter di atas.
          </p>
        </div>
      ) : (
        <div
          id="sensor-chart-panel"
          role="tabpanel"
          aria-labelledby={`chart-tab-${tab}`}
          className="mt-4 h-72 w-full rounded-xl border border-surface-border bg-surface-canvas/40 p-3"
        >
          <ResponsiveContainer width="100%" height="100%" minHeight={240}>
            {tab === 'solid' ? (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <ReferenceArea
                  y1={config.moistureThreshold}
                  y2={100}
                  fill="#DCFCE7"
                  fillOpacity={0.45}
                />
                <ReferenceLine
                  y={config.moistureThreshold}
                  stroke="#F59E0B"
                  strokeDasharray="5 5"
                  label={{
                    value: `Ambang ${config.moistureThreshold}%`,
                    position: 'insideTopRight',
                    fontSize: 11,
                    fill: '#B45309',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="moisture"
                  name="Kelembapan (%)"
                  stroke="#15803D"
                  strokeWidth={2.5}
                  isAnimationActive={false}
                  dot={(props) =>
                    renderAnomalyDot(
                      props as CustomDotProps,
                      (props.payload as ChartPoint | undefined) !== undefined &&
                        (props.payload as ChartPoint).moisture < config.moistureThreshold,
                      '#15803D',
                    )
                  }
                />
                <Line
                  type="monotone"
                  dataKey="temperature"
                  name="Suhu (°C)"
                  stroke="#0891B2"
                  strokeWidth={2}
                  isAnimationActive={false}
                  dot={false}
                />
              </LineChart>
            ) : tab === 'npk' ? (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="nitrogen"
                  name="Nitrogen N (mg/kg)"
                  stroke="#15803D"
                  strokeWidth={2.5}
                  isAnimationActive={false}
                  dot={{ r: 2.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="phosphorus"
                  name="Fosfor P (mg/kg)"
                  stroke="#0891B2"
                  strokeWidth={2.5}
                  isAnimationActive={false}
                  dot={{ r: 2.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="potassium"
                  name="Kalium K (mg/kg)"
                  stroke="#B45309"
                  strokeWidth={2.5}
                  isAnimationActive={false}
                  dot={{ r: 2.5 }}
                />
              </LineChart>
            ) : tab === 'liquid' ? (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis yAxisId="ph" domain={[0, 14]} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="tds" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <ReferenceArea
                  yAxisId="ph"
                  y1={config.phMin}
                  y2={config.phMax}
                  fill="#A5F3FC"
                  fillOpacity={0.35}
                />
                <ReferenceLine yAxisId="ph" y={config.phMin} stroke="#F59E0B" strokeDasharray="4 4" />
                <ReferenceLine yAxisId="ph" y={config.phMax} stroke="#6366F1" strokeDasharray="4 4" />
                <Line
                  yAxisId="ph"
                  type="monotone"
                  dataKey="ph"
                  name="pH Larutan"
                  stroke="#0891B2"
                  strokeWidth={2.5}
                  isAnimationActive={false}
                  dot={(props) => {
                    const p = props.payload as ChartPoint | undefined;
                    const isOut = p !== undefined && (p.ph < config.phMin || p.ph > config.phMax);
                    return renderAnomalyDot(props as CustomDotProps, isOut, '#0891B2');
                  }}
                />
                <Line
                  yAxisId="tds"
                  type="monotone"
                  dataKey="tds"
                  name="TDS (ppm)"
                  stroke="#15803D"
                  strokeWidth={2}
                  isAnimationActive={false}
                  dot={false}
                />
              </LineChart>
            ) : tab === 'tank' ? (
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <ReferenceArea y1={15} y2={95} fill="#ECFEFF" fillOpacity={0.55} />
                <ReferenceLine
                  y={15}
                  stroke="#F59E0B"
                  strokeDasharray="4 4"
                  label={{
                    value: 'Aman Min 15%',
                    position: 'insideTopRight',
                    fontSize: 11,
                    fill: '#B45309',
                  }}
                />
                <ReferenceLine
                  y={95}
                  stroke="#F59E0B"
                  strokeDasharray="4 4"
                  label={{
                    value: 'Aman Maks 95%',
                    position: 'insideBottomRight',
                    fontSize: 11,
                    fill: '#B45309',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="tankPercent"
                  name="Level Tangki (%)"
                  stroke="#0891B2"
                  fill="#A5F3FC"
                  fillOpacity={0.45}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                  dot={(props) => {
                    const p = props.payload as ChartPoint | undefined;
                    const isOut = p !== undefined && (p.tankPercent < 15 || p.tankPercent > 95);
                    return renderAnomalyDot(props as CustomDotProps, isOut, '#0891B2');
                  }}
                />
              </AreaChart>
            ) : (
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="powerW"
                  name="Daya Aktif (W)"
                  stroke="#B45309"
                  fill="#FDE68A"
                  fillOpacity={0.45}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
