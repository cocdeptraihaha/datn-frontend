import { Panel, SA_MUTED } from "@/components/superadmin/ui";
import type { HealthSnapshotFeed, HealthTrendPoint } from "./types";

type Metric = "cpu_percent" | "memory_percent" | "api_p95_ms";
type Reading = { time: number; value: number };
const colors = { cpu_percent: "#2563eb", memory_percent: "#b45309", api_p95_ms: "#7c3aed" };
const names = { cpu_percent: "Tải hệ thống", memory_percent: "RAM", api_p95_ms: "API p95" };
const number = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const clock = (t: number) => new Date(t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

// An absent sample is not a zero. Do not draw lines over missing measurements or missed sampler ticks.
export function splitReadings(rows: HealthTrendPoint[], key: Metric, cadence: number): Reading[][] {
  const segments: Reading[][] = [];
  let previous: number | null = null;
  const interval = cadence * 1000;
  for (const row of rows) {
    const value = row[key];
    const time = Date.parse(row.collected_at);
    if (value === null || !Number.isFinite(value) || !Number.isFinite(time) ||
        (key === "api_p95_ms" && !(Number(row.api_sample_count) > 0))) {
      previous = null;
      continue;
    }
    if (previous === null || time - previous > interval * 1.5 ||
        Math.floor(time / interval) - Math.floor(previous / interval) > 1) segments.push([]);
    segments[segments.length - 1].push({ time, value });
    previous = time;
  }
  return segments;
}

function Plot({ rows, keys, start, end, cadence, unit, label }: {
  rows: HealthTrendPoint[]; keys: Metric[]; start: number; end: number; cadence: number; unit: string; label: string;
}) {
  const series = keys.map(key => ({ key, segments: splitReadings(rows, key, cadence) }));
  const values = series.flatMap(s => s.segments.flat().map(p => p.value));
  if (!values.length) return <p className={`flex min-h-32 items-center justify-center text-center text-sm ${SA_MUTED}`}>Chưa có số đo trong khoảng này.</p>;
  const max = unit === "%" ? 100 : Math.max(1, Math.ceil(Math.max(...values)));
  const x = (t: number) => 5 + (t - start) / (end - start) * 390;
  const y = (v: number) => 115 - Math.min(max, Math.max(0, v)) / max * 108;
  return (
    <figure aria-label={label} className="min-w-0">
      <div className="mb-2 flex flex-wrap gap-3 text-xs" aria-label="Chú thích">
        {keys.map(key => <span key={key} className="inline-flex items-center gap-1.5"><span aria-hidden className="h-1 w-4 rounded" style={{ backgroundColor: colors[key] }} />{names[key]}</span>)}
      </div>
      <div className="flex items-stretch gap-2">
        <div className={`flex shrink-0 flex-col justify-between py-1 text-right text-xs tabular-nums ${SA_MUTED}`}><span>{number(max)} {unit}</span><span>0</span></div>
        <svg role="img" aria-label={label} viewBox="0 0 400 120" preserveAspectRatio="none" className="h-32 min-w-0 flex-1">
          {[7, 61, 115].map(v => <line key={v} x1={5} x2={395} y1={v} y2={v} stroke="var(--sa-border)" vectorEffect="non-scaling-stroke" />)}
          {series.map(({ key, segments }) => <g key={key} stroke={colors[key]} fill={colors[key]}>
            {segments.map((segment, i) => <g key={i}>
              {segment.length > 1 && <polyline fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray={key === "memory_percent" ? "5 3" : undefined} points={segment.map(p => `${x(p.time)},${y(p.value)}`).join(" ")} />}
              {segment.map(p => <circle key={p.time} r={2} cx={x(p.time)} cy={y(p.value)} stroke="none"><title>{`${clock(p.time)} · ${names[key]}: ${number(p.value)} ${unit}`}</title></circle>)}
            </g>)}
          </g>)}
        </svg>
      </div>
      <figcaption className={`mt-1 flex justify-between text-xs tabular-nums ${SA_MUTED}`}><span>{clock(start)}</span><span>{clock(end)}</span></figcaption>
    </figure>
  );
}

export function HealthTrends({ feed }: { feed: HealthSnapshotFeed }) {
  const end = Date.parse(feed.server_time);
  const start = end - feed.window_minutes * 60_000;
  const rows = feed.history.filter(row => {
    const t = Date.parse(row.collected_at);
    return t >= start && t <= end;
  }).sort((a, b) => Date.parse(a.collected_at) - Date.parse(b.collected_at));
  const shared = { rows, start, end, cadence: feed.collected_every_seconds };
  const latestApi = rows.at(-1);
  const count = latestApi?.api_sample_count;
  return (
    <section aria-label="Lịch sử sức khỏe" className="space-y-3">
      <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
        <Panel className="min-w-0" title={`Tải hệ thống và RAM · ${feed.window_minutes} phút`} description="Tải trung bình 1 phút chia số lõi và quy đổi sang phần trăm (tối đa 100%), không phải tỷ lệ CPU bận; RAM là tỷ lệ bộ nhớ đã dùng.">
          <Plot {...shared} keys={["cpu_percent", "memory_percent"]} unit="%" label="Xu hướng Tải hệ thống và RAM trên VPS backend" />
        </Panel>
        <Panel className="min-w-0" title={`Độ trễ API p95 · ${feed.window_minutes} phút`} description={`Số request dùng tính p95 tại điểm gần nhất: ${count == null ? "chưa có dữ liệu" : number(count)}. Mỗi điểm lấy tối đa 256 request của phút liền trước.`}>
          <Plot {...shared} keys={["api_p95_ms"]} unit="ms" label="Xu hướng độ trễ API p95 (mili giây)" />
        </Panel>
      </div>
      {rows.length > 0 && <details className="rounded-xl border border-[var(--sa-border)] p-3 text-sm">
        <summary className="cursor-pointer font-medium">Xem {rows.length} lần lấy mẫu</summary>
        <p className={`my-2 text-xs ${SA_MUTED}`}>Khoảng trống là lúc không có số đo. Mỗi dòng là một lần backend lấy mẫu.</p>
        <div className="overflow-x-auto"><table className="w-full text-left text-xs tabular-nums">
          <caption className="sr-only">Số đo thực tế theo thời gian</caption>
          <thead><tr>{["Giờ", "Tải hệ thống (%)", "RAM (%)", "p95 (ms)", "Mẫu p95"].map(s => <th key={s} scope="col" className="px-2 py-2">{s}</th>)}</tr></thead>
          <tbody>{[...rows].reverse().map(row => <tr key={row.collected_at} className="border-t border-[var(--sa-border)]">
            <th scope="row" className="px-2 py-1 font-medium">{clock(Date.parse(row.collected_at))}</th>
            {[row.cpu_percent, row.memory_percent, (row.api_sample_count ?? 0) > 0 ? row.api_p95_ms : null, row.api_sample_count].map((v,i) => <td key={i} className="px-2 py-1">{v == null ? "—" : number(v)}</td>)}
          </tr>)}</tbody>
        </table></div>
      </details>}
    </section>
  );
}
