import { useEffect, useMemo, useRef, useState } from "react";
import { Cpu, HardDrive, MemoryStick, Thermometer } from "lucide-react";
import type { HardwareSample, HardwareSnapshot } from "../types/pihub";
import { formatBytes } from "../utils/format";

type RangeKey = "1m" | "5m" | "15m";

function formatUptime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getTempStatus(tempC: number): { label: string; className: string } {
  if (tempC >= 75) return { label: "High", className: "text-rose-400" };
  if (tempC >= 62) return { label: "Warm", className: "text-amber-400" };
  if (tempC >= 45) return { label: "Optimal", className: "text-emerald-400" };
  return { label: "Cool", className: "text-sky-400" };
}

interface InteractiveAreaChartProps {
  samples: HardwareSample[];
  valueAccessor: (s: HardwareSample) => number;
  minVal: number;
  maxVal: number;
  strokeColor: string;
  unit: string;
  label: string;
  secondaryFormatter?: (s: HardwareSample) => string;
}

function InteractiveAreaChart({
  samples,
  valueAccessor,
  minVal,
  maxVal,
  strokeColor,
  unit,
  label,
  secondaryFormatter,
}: InteractiveAreaChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const width = 320;
  const height = 96;
  const padX = 4;
  const padTop = 8;
  const padBottom = 6;

  const computed = useMemo(() => {
    const list =
      samples.length >= 2
        ? samples
        : samples.length === 1
          ? [samples[0], samples[0]]
          : [];
    if (list.length === 0) return null;

    const span = Math.max(1, maxVal - minVal);
    const pts = list.map((sample, idx) => {
      const x = padX + (idx / (list.length - 1)) * (width - padX * 2);
      const raw = valueAccessor(sample);
      const clamped = Math.min(maxVal, Math.max(minVal, raw));
      const y =
        padTop +
        (1 - (clamped - minVal) / span) * (height - padTop - padBottom);
      return { x, y, raw, sample };
    });

    const linePath = pts
      .map(
        (p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
      )
      .join(" ");
    const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${height - padBottom} L ${pts[0].x.toFixed(1)} ${height - padBottom} Z`;
    return { pts, linePath, areaPath };
  }, [samples, valueAccessor, minVal, maxVal]);

  const handlePointer = (clientX: number) => {
    if (!svgRef.current || !computed || computed.pts.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = Math.max(
      0,
      Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)),
    );
    const idx = Math.round(relX * (computed.pts.length - 1));
    setHoverIdx(idx);
  };

  if (!computed) {
    return (
      <div className="flex h-24 items-center justify-center rounded-xl bg-[var(--bg)] text-xs text-[var(--fg-muted)]">
        Collecting telemetry samples…
      </div>
    );
  }

  const gradId = `pihub-grad-${label.replace(/[^a-zA-Z0-9]/g, "").toLowerCase()}`;
  const activePt =
    hoverIdx !== null && computed.pts[hoverIdx] ? computed.pts[hoverIdx] : null;

  return (
    <div className="relative">
      <div className="mb-1.5 flex h-5 items-center justify-between text-[11px] text-[var(--fg-muted)] tabular-nums">
        {activePt ? (
          <>
            <span className="font-mono text-[var(--fg)]">
              {activePt.raw.toFixed(unit === "°C" ? 1 : 1)}
              {unit}
              {secondaryFormatter
                ? ` · ${secondaryFormatter(activePt.sample)}`
                : ""}
            </span>
            <span className="font-mono">
              {formatClock(activePt.sample.timestamp)}
            </span>
          </>
        ) : (
          <>
            <span>Live curve</span>
            <span className="font-mono">
              {minVal}–{maxVal}
              {unit}
            </span>
          </>
        )}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="h-24 w-full touch-none select-none overflow-visible"
        role="img"
        aria-label={`${label} history chart`}
        onPointerMove={(e) => handlePointer(e.clientX)}
        onPointerDown={(e) => handlePointer(e.clientX)}
        onPointerLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.34" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle reference lines */}
        {[0.25, 0.5, 0.75].map((ratio) => {
          const gy = padTop + ratio * (height - padTop - padBottom);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={gy}
              y2={gy}
              stroke="var(--border)"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
          );
        })}

        <path d={computed.areaPath} fill={`url(#${gradId})`} />
        <path
          d={computed.linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {activePt && (
          <>
            <line
              x1={activePt.x}
              x2={activePt.x}
              y1={padTop}
              y2={height - padBottom}
              stroke="var(--fg-muted)"
              strokeWidth="1"
              strokeDasharray="2 3"
              opacity="0.7"
            />
            <circle
              cx={activePt.x}
              cy={activePt.y}
              r="4.5"
              fill="var(--surface)"
              stroke={strokeColor}
              strokeWidth="2.5"
            />
          </>
        )}
      </svg>
    </div>
  );
}

export function HardwareMonitorWidget({
  onOpenLibrary,
}: {
  onOpenLibrary?: () => void;
}) {
  const [range, setRange] = useState<RangeKey>("5m");
  const [snapshot, setSnapshot] = useState<HardwareSnapshot | null>(null);
  const [historyByRange, setHistoryByRange] = useState<HardwareSample[]>([]);

  // Fetch exact range whenever user switches 1m / 5m / 15m
  useEffect(() => {
    let active = true;
    fetch(`/api/system/metrics?range=${range}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: HardwareSnapshot | null) => {
        if (active && data) {
          setSnapshot(data);
          setHistoryByRange(data.history);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [range]);

  // Subscribe to real-time SSE telemetry updates every 2s
  useEffect(() => {
    const source = new EventSource("/api/system/stream");
    source.onmessage = (ev) => {
      try {
        const next = JSON.parse(ev.data) as HardwareSnapshot;
        setSnapshot(next);
        const cutoffMs =
          range === "1m" ? 60_000 : range === "15m" ? 900_000 : 300_000;
        const now = Date.now();
        setHistoryByRange((prev) => {
          const latestSample = next.history[next.history.length - 1];
          if (!latestSample) return prev;
          const alreadyHas =
            prev.length > 0 &&
            prev[prev.length - 1].timestamp === latestSample.timestamp;
          const merged = alreadyHas ? prev : [...prev, latestSample];
          return merged.filter((s) => now - s.timestamp <= cutoffMs);
        });
      } catch {
        // ignore malformed packet
      }
    };
    return () => {
      source.close();
    };
  }, [range]);

  if (!snapshot) {
    return (
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[var(--fg)]">
            Hardware Monitor
          </h2>
          <span className="text-xs text-[var(--fg-muted)]">
            Connecting to system sensors…
          </span>
        </div>
      </section>
    );
  }

  const tempStatus = getTempStatus(snapshot.cpuTempC);
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const diskOffset =
    ringCircumference *
    (1 - Math.min(100, Math.max(0, snapshot.diskUsedPct)) / 100);
  const topFolders = snapshot.folderBreakdown.slice(0, 4);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--fg)] md:text-2xl">
            Hardware Monitor
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fg-muted)] font-mono tabular-nums">
            {snapshot.hostname} · {snapshot.platform} {snapshot.arch} ·{" "}
            {snapshot.cpuCores} cores · Up {formatUptime(snapshot.uptimeSec)}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
          {(["1m", "5m", "15m"] as const).map((key) => {
            const active = range === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`min-h-[38px] min-w-[48px] rounded-lg px-3 text-xs font-semibold tabular-nums transition-colors touch-manipulation focus-ring ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                {key}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* CPU Temperature Card */}
        <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-xs font-medium text-[var(--fg-muted)]">
                <Thermometer className="h-4 w-4" />
                <span>CPU Temperature</span>
              </p>
              <div className="mt-2 flex items-baseline gap-2.5">
                <span className="font-display text-3xl font-bold tracking-tight text-[var(--fg)] tabular-nums">
                  {snapshot.cpuTempC.toFixed(1)}°C
                </span>
                <span
                  className={`text-xs font-semibold ${tempStatus.className}`}
                >
                  {tempStatus.label}
                </span>
              </div>
            </div>
            <div className="text-right">
              <p className="flex items-center justify-end gap-1 font-mono text-xs text-[var(--fg)] tabular-nums">
                <Cpu className="h-3.5 w-3.5 text-[var(--fg-muted)]" />
                <span>{snapshot.cpuLoadPct}%</span>
              </p>
              <p className="mt-1 text-[11px] text-[var(--fg-muted)]">
                {snapshot.sensorSource === "thermal-zone"
                  ? "Thermal zone"
                  : "Load est."}
              </p>
            </div>
          </div>

          <InteractiveAreaChart
            samples={historyByRange}
            valueAccessor={(s) => s.cpuTempC}
            minVal={30}
            maxVal={85}
            strokeColor={snapshot.cpuTempC >= 70 ? "#fb7185" : "var(--accent)"}
            unit="°C"
            label="CPU Temperature"
            secondaryFormatter={(s) => `Load ${s.cpuLoadPct}%`}
          />
        </article>

        {/* RAM Usage Card */}
        <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-xs font-medium text-[var(--fg-muted)]">
                <MemoryStick className="h-4 w-4" />
                <span>RAM Usage</span>
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold tracking-tight text-[var(--fg)] tabular-nums">
                  {snapshot.ramUsedPct.toFixed(1)}%
                </span>
              </div>
            </div>
            <div className="text-right font-mono text-xs tabular-nums">
              <p className="text-[var(--fg)]">
                {formatBytes(snapshot.ramUsedBytes)}
              </p>
              <p className="mt-1 text-[var(--fg-muted)]">
                of {formatBytes(snapshot.ramTotalBytes)}
              </p>
            </div>
          </div>

          <InteractiveAreaChart
            samples={historyByRange}
            valueAccessor={(s) => s.ramUsedPct}
            minVal={0}
            maxVal={100}
            strokeColor="#38bdf8"
            unit="%"
            label="RAM Usage"
            secondaryFormatter={(s) => formatBytes(s.ramUsedBytes)}
          />
        </article>

        {/* Disk Space Card */}
        <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-medium text-[var(--fg-muted)]">
                <HardDrive className="h-4 w-4" />
                <span>Disk Space</span>
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold tracking-tight text-[var(--fg)] tabular-nums">
                  {snapshot.diskUsedPct.toFixed(0)}%
                </span>
                <span className="text-xs text-[var(--fg-muted)]">used</span>
              </div>
              <p className="mt-1 font-mono text-xs text-[var(--fg-muted)] tabular-nums">
                {formatBytes(snapshot.diskFreeBytes)} free of{" "}
                {formatBytes(snapshot.diskTotalBytes)}
              </p>
            </div>

            <div className="relative h-24 w-24 shrink-0">
              <svg viewBox="0 0 96 96" className="h-24 w-24 -rotate-90">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke={
                    snapshot.diskUsedPct >= 90 ? "#fb7185" : "var(--accent)"
                  }
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={diskOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-xs font-semibold text-[var(--fg)] tabular-nums">
                  {formatBytes(snapshot.mediaVaultBytes)}
                </span>
                <span className="text-[10px] text-[var(--fg-muted)]">
                  Vault
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              {topFolders.map((f) => (
                <button
                  key={f.relativePath}
                  type="button"
                  onClick={onOpenLibrary}
                  className="flex items-center justify-between gap-2 rounded-lg py-1 text-left hover:text-[var(--accent)] transition-colors focus-ring"
                >
                  <span className="truncate text-[var(--fg-muted)]">
                    {f.name}
                  </span>
                  <span className="font-mono text-[var(--fg)] tabular-nums shrink-0">
                    {f.fileCount}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
