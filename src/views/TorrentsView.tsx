import { useState } from "react";
import { Download, Pause, Play, Plus, Trash2 } from "lucide-react";
import type { TorrentStatus } from "../types/pihub";
import { usePiHub } from "../context/PiHubContext";
import { formatBytes, formatRate } from "../utils/format";

export function TorrentsView() {
  const {
    state,
    addTorrent,
    updateTorrentStatus,
    deleteTorrent,
    updateSettings,
  } = usePiHub();
  const [filter, setFilter] = useState<"all" | TorrentStatus>("all");
  const [source, setSource] = useState("");
  const [name, setName] = useState("");
  const [targetFolder, setTargetFolder] = useState("Movies");
  const [showAdd, setShowAdd] = useState(false);

  if (!state) return null;

  const filtered = state.torrents.filter(
    (t) => filter === "all" || t.status === filter,
  );
  const totalDown = state.torrents.reduce((s, t) => s + t.downloadRateBps, 0);
  const totalUp = state.torrents.reduce((s, t) => s + t.uploadRateBps, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await addTorrent({ source, name, targetFolder });
    if (ok) {
      setSource("");
      setName("");
      setShowAdd(false);
    }
  };

  return (
    <div className="pihub-view space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--fg)] md:text-3xl">
            Torrent Client
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Queue magnet links and .torrent transfers directly into your Pi-Hub
            media folders.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="flex h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0 focus-ring"
        >
          <Plus className="h-4 w-4" />
          <span>Add Torrent</span>
        </button>
      </div>

      {/* Add Form */}
      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <input
            type="text"
            required
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="magnet:?xt=urn:btih:... or https://.../file.torrent"
            className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 font-mono text-xs text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus-ring"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Optional display name"
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)] sm:col-span-2 focus-ring"
            />
            <select
              value={targetFolder}
              onChange={(e) => setTargetFolder(e.target.value)}
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--fg)] focus-ring"
            >
              <option value="Movies">Save to /Movies</option>
              <option value="Series">Save to /Series</option>
              <option value="Music">Save to /Music</option>
              <option value="Downloads">Save to /Downloads</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="h-10 rounded-xl border border-[var(--border)] px-4 text-sm text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:opacity-90"
            >
              Queue Transfer
            </button>
          </div>
        </form>
      )}

      {/* Bandwidth Limits */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 md:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--fg-muted)]">Download Limit</span>
            <span className="font-mono text-[var(--fg)] tabular-nums">
              {formatRate(state.settings.globalDownloadLimitKbps * 1024)} max ·{" "}
              {formatRate(totalDown)} active
            </span>
          </div>
          <input
            type="range"
            min={500}
            max={50000}
            step={500}
            value={state.settings.globalDownloadLimitKbps}
            onChange={(e) =>
              updateSettings({
                globalDownloadLimitKbps: Number(e.target.value),
              })
            }
            className="pihub-slider w-full"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--fg-muted)]">Upload Limit</span>
            <span className="font-mono text-[var(--fg)] tabular-nums">
              {formatRate(state.settings.globalUploadLimitKbps * 1024)} max ·{" "}
              {formatRate(totalUp)} active
            </span>
          </div>
          <input
            type="range"
            min={100}
            max={20000}
            step={100}
            value={state.settings.globalUploadLimitKbps}
            onChange={(e) =>
              updateSettings({ globalUploadLimitKbps: Number(e.target.value) })
            }
            className="pihub-slider w-full"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
        {(
          ["all", "downloading", "seeding", "paused", "completed"] as const
        ).map((tab) => {
          const active = filter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 focus-ring ${
                active
                  ? "bg-[var(--accent)] text-white"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* Transfer List */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <Download className="h-8 w-8 text-[var(--fg-muted)] opacity-50" />
            <p className="mt-3 text-sm text-[var(--fg-muted)]">
              No transfers in this view.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {filtered.map((t) => (
              <div
                key={t.id}
                className="pihub-file-row flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between md:p-5"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="truncate font-display text-base font-semibold text-[var(--fg)]">
                      {t.name}
                    </h3>
                    <span className="font-mono text-xs capitalize text-[var(--fg-muted)] tabular-nums">
                      {t.status} · {t.progress}%
                    </span>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
                    <div
                      className={`h-full transition-all ${
                        t.status === "paused"
                          ? "bg-[var(--fg-muted)]"
                          : "bg-[var(--accent)]"
                      }`}
                      style={{ width: `${Math.min(100, t.progress)}%` }}
                    />
                  </div>

                  <p className="font-mono text-xs text-[var(--fg-muted)] tabular-nums">
                    {formatBytes(t.downloadedBytes)} /{" "}
                    {formatBytes(t.sizeBytes)} · /{t.targetFolder} · Seeds{" "}
                    {t.seeds} · Peers {t.peers} · Ratio {t.ratio.toFixed(2)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {t.status === "paused" ? (
                    <button
                      type="button"
                      onClick={() =>
                        updateTorrentStatus(
                          t.id,
                          t.progress >= 100 ? "seeding" : "downloading",
                        )
                      }
                      aria-label={`Resume ${t.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--fg)] hover:border-[var(--accent)]"
                    >
                      <Play className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateTorrentStatus(t.id, "paused")}
                      aria-label={`Pause ${t.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--fg)] hover:border-[var(--accent)]"
                    >
                      <Pause className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteTorrent(t.id)}
                    aria-label={`Remove ${t.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--fg-muted)] hover:border-rose-500/40 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-xs text-[var(--fg-muted)]">
        On Raspberry Pi OS, connect Pi-Hub&apos;s transfer queue directly to a
        local Transmission or WebTorrent daemon to bind live BitTorrent peer
        sockets inside <code className="font-mono">/srv/pi-hub/media</code>.
      </p>
    </div>
  );
}
