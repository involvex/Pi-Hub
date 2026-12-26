import { useMemo } from "react";
import { RotateCcw, X } from "lucide-react";

export type EqPresetId =
  | "flat"
  | "rock"
  | "pop"
  | "acoustic"
  | "bass-boost"
  | "custom";

export interface EqBandMeta {
  frequency: number;
  label: string;
  type: BiquadFilterType;
  q: number;
}

export const EQ_BANDS: EqBandMeta[] = [
  { frequency: 60, label: "60 Hz", type: "lowshelf", q: 1 },
  { frequency: 230, label: "230 Hz", type: "peaking", q: 1.1 },
  { frequency: 910, label: "910 Hz", type: "peaking", q: 1.1 },
  { frequency: 3600, label: "3.6 kHz", type: "peaking", q: 1.1 },
  { frequency: 14000, label: "14 kHz", type: "highshelf", q: 1 },
];

export const EQ_PRESETS: Array<{
  id: Exclude<EqPresetId, "custom">;
  label: string;
  gains: [number, number, number, number, number];
}> = [
  { id: "flat", label: "Flat", gains: [0, 0, 0, 0, 0] },
  { id: "rock", label: "Rock", gains: [4.5, 2.5, -1, 3, 4.5] },
  { id: "pop", label: "Pop", gains: [-1.5, 2.5, 4, 2, -1] },
  { id: "acoustic", label: "Acoustic", gains: [3, 2, 1, 2.5, 3.5] },
  { id: "bass-boost", label: "Bass Boost", gains: [7.5, 4.5, 0, -0.5, 0] },
];

interface AudioEqualizerPanelProps {
  enabled: boolean;
  preset: EqPresetId;
  gains: number[];
  isYouTube: boolean;
  crossOriginLimited: boolean;
  onToggleEnabled: () => void;
  onSelectPreset: (preset: Exclude<EqPresetId, "custom">) => void;
  onChangeBand: (index: number, value: number) => void;
  onReset: () => void;
  onClose: () => void;
}

export function AudioEqualizerPanel({
  enabled,
  preset,
  gains,
  isYouTube,
  crossOriginLimited,
  onToggleEnabled,
  onSelectPreset,
  onChangeBand,
  onReset,
  onClose,
}: AudioEqualizerPanelProps) {
  const curve = useMemo(() => {
    const w = 320;
    const h = 68;
    const padX = 16;
    const padY = 10;
    const usableW = w - padX * 2;
    const usableH = h - padY * 2;

    const pts = gains.map((g, i) => {
      const effective = enabled ? g : 0;
      const clamped = Math.max(-12, Math.min(12, effective));
      const x = padX + (i / (EQ_BANDS.length - 1)) * usableW;
      const y = padY + ((12 - clamped) / 24) * usableH;
      return { x, y };
    });

    if (pts.length === 0) return { line: "", area: "", pts: [] as Array<{ x: number; y: number }>, midY: h / 2 };

    let line = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      const cx = (curr.x + next.x) / 2;
      line += ` C ${cx.toFixed(1)} ${curr.y.toFixed(1)}, ${cx.toFixed(1)} ${next.y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
    }
    const midY = padY + usableH / 2;
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${midY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${midY.toFixed(1)} Z`;
    return { line, area, pts, midY };
  }, [enabled, gains]);

  return (
    <div
      role="dialog"
      aria-label="Audio Equalizer"
      className="fixed inset-x-3 bottom-24 z-30 mx-auto w-auto max-w-lg rounded-2xl border border-white/15 bg-[#11141a]/95 p-4 text-[#f3f5f8] shadow-2xl backdrop-blur-xl sm:inset-x-auto sm:right-6 sm:bottom-auto sm:top-[4.5rem] sm:w-[400px] sm:p-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold leading-tight">
            Audio Equalizer
          </h3>
          <p className="mt-0.5 text-xs text-white/55">
            {enabled
              ? preset === "custom"
                ? "Custom curve"
                : EQ_PRESETS.find((p) => p.id === preset)?.label
              : "Bypassed"}
            {" · 5-band"}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onReset}
            title="Reset to Flat"
            aria-label="Reset equalizer to flat"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white focus-ring"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={onToggleEnabled}
            className={`relative h-8 w-12 shrink-0 rounded-full border transition-colors focus-ring ${
              enabled
                ? "border-[var(--accent)] bg-[var(--accent)]"
                : "border-white/20 bg-white/10"
            }`}
            aria-label="Toggle equalizer"
          >
            <span
              className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                enabled ? "translate-x-5" : "translate-x-0.5"
              }`}
            />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close equalizer"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white focus-ring"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="mt-3.5 flex flex-wrap gap-1.5">
        {EQ_PRESETS.map((p) => {
          const active = enabled && preset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPreset(p.id)}
              className={`min-h-[40px] flex-1 touch-manipulation rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap focus-ring ${
                active
                  ? "bg-[var(--accent)] text-white"
                  : "border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Response Curve Preview */}
      <div className="mt-3.5 rounded-xl border border-white/10 bg-black/40 px-2 py-1.5">
        <svg
          viewBox="0 0 320 68"
          className="h-[68px] w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="pihub-eq-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line
            x1="12"
            x2="308"
            y1={curve.midY}
            y2={curve.midY}
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          {curve.area && (
            <path d={curve.area} fill="url(#pihub-eq-fill)" />
          )}
          {curve.line && (
            <path
              d={curve.line}
              fill="none"
              stroke={enabled ? "var(--accent)" : "rgba(255,255,255,0.35)"}
              strokeWidth="2.2"
              strokeLinecap="round"
              className="transition-all duration-150"
            />
          )}
          {curve.pts.map((pt, idx) => (
            <circle
              key={EQ_BANDS[idx].frequency}
              cx={pt.x}
              cy={pt.y}
              r="3.2"
              fill="#11141a"
              stroke={enabled ? "var(--accent)" : "rgba(255,255,255,0.4)"}
              strokeWidth="2"
            />
          ))}
        </svg>
      </div>

      {/* 5-Band Sliders */}
      <div className="mt-4 space-y-2.5">
        {EQ_BANDS.map((band, index) => {
          const val = gains[index] ?? 0;
          return (
            <div key={band.frequency} className="flex items-center gap-3">
              <span className="w-14 shrink-0 font-mono text-[11px] text-white/65 tabular-nums">
                {band.label}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={val}
                onChange={(e) => onChangeBand(index, Number(e.target.value))}
                aria-label={`${band.label} gain`}
                className="pihub-slider flex-1"
              />
              <span className="w-14 shrink-0 text-right font-mono text-[11px] text-white/85 tabular-nums">
                {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)} dB
              </span>
            </div>
          );
        })}
      </div>

      {(isYouTube || crossOriginLimited) && (
        <p className="mt-3.5 border-t border-white/10 pt-3 text-[11px] leading-relaxed text-white/55">
          {isYouTube
            ? "Browser security limits live audio filtering on YouTube embeds. Your preset stays saved and applies automatically to local and offline media."
            : "This remote stream restricts audio filtering. Your preset applies directly to local vault and offline files."}
        </p>
      )}
    </div>
  );
}
