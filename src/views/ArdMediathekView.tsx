import { useCallback, useEffect, useState } from "react";
import { Download, ExternalLink, Loader2, Play, Search } from "lucide-react";
import type { ArdItem } from "../types/pihub";
import { usePiHub } from "../context/PiHubContext";
import { SafeImage } from "../components/SafeImage";
import { formatDuration, formatRelativeDate } from "../utils/format";

const CHANNELS = ["ALL", "ARD", "NDR", "WDR", "BR", "SWR", "MDR", "arte"];

export function ArdMediathekView() {
  const { playMedia, notify } = usePiHub();
  const [query, setQuery] = useState("");
  const [channel, setChannel] = useState("ALL");
  const [items, setItems] = useState<ArdItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const runSearch = useCallback(async (q: string, ch: string) => {
    setLoading(true);
    setNote(null);
    try {
      const params = new URLSearchParams({ q, channel: ch, size: "18" });
      const res = await fetch(`/api/ard/search?${params.toString()}`);
      const data = (await res.json()) as {
        items?: ArdItem[];
        live?: boolean;
        note?: string;
      };
      setItems(data.items ?? []);
      setLive(Boolean(data.live));
      setNote(data.note ?? null);
    } catch {
      setItems([]);
      setLive(false);
      setNote("Unable to reach the ARD Mediathek proxy right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      runSearch(query, channel);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [channel, query, runSearch]);

  const handleSaveOffline = async (item: ArdItem) => {
    const videoUrl = item.urlVideo || item.urlVideoLow || item.urlVideoHd;
    if (!videoUrl) {
      notify("No direct MP4 stream available for offline saving.", "error");
      return;
    }
    setSavingId(item.id);
    try {
      const res = await fetch("/api/ard/save-offline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: videoUrl, title: item.title }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        relativePath?: string;
      };
      if (!res.ok || !data.ok) {
        notify(data.error || "Offline download failed.", "error");
      } else {
        notify(`Saved offline to ${data.relativePath}`, "success");
      }
    } catch {
      notify("Could not download stream offline.", "error");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="pihub-view space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--fg)] md:text-3xl">
            ARD Mediathek
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Search and stream German public broadcasts from ARD, NDR, WDR, BR,
            SWR, MDR, and ARTE.
          </p>
        </div>
        {!live && (
          <span className="text-xs font-medium text-amber-400">
            Preview catalog
          </span>
        )}
      </div>

      {/* Search & Channel Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documentaries, Tagesschau, Tatort, Wissen…"
              className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-11 pr-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus-ring"
            />
          </div>
          <button
            type="button"
            onClick={() => runSearch(query, channel)}
            className="h-12 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0 focus-ring"
          >
            Search
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pt-1">
          {CHANNELS.map((ch) => {
            const active = channel === ch;
            return (
              <button
                key={ch}
                type="button"
                onClick={() => setChannel(ch)}
                className={`min-h-[40px] rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-ring ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--surface-elevated)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                {ch === "ALL" ? "All ARD" : ch}
              </button>
            );
          })}
        </div>
      </div>

      {note && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          {note}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center gap-3 text-sm text-[var(--fg-muted)]">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Searching ARD Mediathek…</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-12 text-center">
          <p className="text-sm text-[var(--fg-muted)]">
            No broadcasts matched your search. Try another term or switch
            broadcaster.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-[var(--accent)]/50"
            >
              <button
                type="button"
                onClick={() => {
                  const streamUrl =
                    item.urlVideoHd || item.urlVideo || item.urlVideoLow || "";
                  playMedia(
                    {
                      id: `ard-${item.id}`,
                      title: item.title,
                      subtitle: item.topic,
                      source: "ard",
                      mediaType: "video",
                      url: streamUrl,
                      coverUrl: item.coverUrl,
                      duration: item.duration,
                      channel: item.channel,
                      description: item.description,
                    },
                    true,
                  );
                }}
                className="relative aspect-video w-full overflow-hidden bg-black text-left focus-ring"
              >
                <SafeImage
                  src={item.coverUrl}
                  alt={item.title}
                  fallbackTitle={item.channel}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <span className="pihub-play-fab absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-sm group-hover:bg-[var(--accent)]">
                  <Play className="h-4 w-4 fill-current translate-x-[1px]" />
                </span>
              </button>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <p className="text-xs text-[var(--fg-muted)] tabular-nums">
                    {item.channel} · {item.topic}
                    {item.duration > 0
                      ? ` · ${formatDuration(item.duration)}`
                      : ""}
                  </p>
                  <h3 className="mt-1 line-clamp-2 font-display text-base font-semibold text-[var(--fg)]">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                  <span className="text-xs text-[var(--fg-muted)] tabular-nums">
                    {formatRelativeDate(item.timestamp)}
                  </span>
                  <div className="flex items-center gap-1">
                    {item.urlVideo && (
                      <button
                        type="button"
                        onClick={() => handleSaveOffline(item)}
                        disabled={savingId === item.id}
                        className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)] focus-ring"
                      >
                        {savingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        <span>Save</span>
                      </button>
                    )}
                    {item.urlWebsite && (
                      <a
                        href={item.urlWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)] focus-ring"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
