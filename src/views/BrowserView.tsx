import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  ExternalLink,
  Loader2,
  Play,
  Plus,
  RotateCw,
  Shield,
  ShieldOff,
  Trash2,
  X,
} from "lucide-react";
import type { BrowserTab } from "../types/pihub";
import { usePiHub } from "../context/PiHubContext";
import { YouTubePlayer } from "../components/YouTubePlayer";

interface PreviewResult {
  url: string;
  hostname: string;
  title: string;
  drmProtected: boolean;
  embedAllowed: boolean;
  youtubeId: string | null;
  blockedRequests: string[];
  videos: string[];
  summary: string;
}

export function BrowserView() {
  const {
    state,
    updateSettings,
    addBookmark,
    removeBookmark,
    playMedia,
    notify,
    playerExpanded,
  } = usePiHub();
  const [tabs, setTabs] = useState<BrowserTab[]>([
    {
      id: "tab-1",
      title: "New Tab",
      url: "",
      history: [],
      historyIndex: -1,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState("tab-1");
  const [addressInput, setAddressInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bookmarkFormOpen, setBookmarkFormOpen] = useState(false);
  const [bmTitle, setBmTitle] = useState("");
  const [bmUrl, setBmUrl] = useState("");

  if (!state) return null;

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const adBlockerOn = state.settings.adBlockerEnabled;

  const loadUrl = async (rawUrl: string, pushHistory = true) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setPreview(null);
      setErrorMsg(null);
      return;
    }
    const normalized = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    setAddressInput(normalized);
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch(
        `/api/browser/preview?url=${encodeURIComponent(normalized)}`,
      );
      const data = (await res.json()) as PreviewResult & { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || "Could not load URL.");
        setPreview(null);
        return;
      }
      setPreview(data);
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== activeTab.id) return t;
          const nextHistory = pushHistory
            ? [...t.history.slice(0, t.historyIndex + 1), normalized]
            : t.history;
          return {
            ...t,
            title: data.title || data.hostname,
            url: normalized,
            history: nextHistory,
            historyIndex: pushHistory ? nextHistory.length - 1 : t.historyIndex,
          };
        }),
      );
      if (data.blockedRequests?.length) {
        notify(`Blocked ${data.blockedRequests.length} ad/tracker domains.`);
      }
    } catch {
      setErrorMsg("Server preview proxy could not reach this address.");
      setPreview(null);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (activeTab.historyIndex <= 0) return;
    const prevIdx = activeTab.historyIndex - 1;
    const targetUrl = activeTab.history[prevIdx];
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id ? { ...t, historyIndex: prevIdx } : t,
      ),
    );
    loadUrl(targetUrl, false);
  };

  const handleForward = () => {
    if (activeTab.historyIndex >= activeTab.history.length - 1) return;
    const nextIdx = activeTab.historyIndex + 1;
    const targetUrl = activeTab.history[nextIdx];
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id ? { ...t, historyIndex: nextIdx } : t,
      ),
    );
    loadUrl(targetUrl, false);
  };

  const handleNewTab = () => {
    const id = `tab-${Date.now()}`;
    setTabs((prev) => [
      ...prev,
      { id, title: "New Tab", url: "", history: [], historyIndex: -1 },
    ]);
    setActiveTabId(id);
    setAddressInput("");
    setPreview(null);
    setErrorMsg(null);
  };

  const handleCloseTab = (id: string) => {
    if (tabs.length === 1) {
      setAddressInput("");
      setPreview(null);
      setTabs([
        {
          id: "tab-1",
          title: "New Tab",
          url: "",
          history: [],
          historyIndex: -1,
        },
      ]);
      setActiveTabId("tab-1");
      return;
    }
    const remaining = tabs.filter((t) => t.id !== id);
    setTabs(remaining);
    if (activeTabId === id) {
      const next = remaining[remaining.length - 1];
      setActiveTabId(next.id);
      setAddressInput(next.url);
      if (next.url) loadUrl(next.url, false);
      else setPreview(null);
    }
  };

  const handleAddBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await addBookmark({
      title: bmTitle,
      url: bmUrl,
      category: "Streaming",
    });
    if (ok) {
      setBmTitle("");
      setBmUrl("");
      setBookmarkFormOpen(false);
    }
  };

  return (
    <div className="pihub-view space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--fg)] md:text-3xl">
            Web Browser
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Browse video sites with built-in tracker blocking and DRM kiosk
            handoff for Amazon Prime Video.
          </p>
        </div>

        <button
          type="button"
          onClick={() => updateSettings({ adBlockerEnabled: !adBlockerOn })}
          className={`flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-ring ${
            adBlockerOn
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
          }`}
        >
          {adBlockerOn ? (
            <Shield className="h-4 w-4" />
          ) : (
            <ShieldOff className="h-4 w-4" />
          )}
          <span className="tabular-nums">
            Ad Blocker {adBlockerOn ? "On" : "Off"} ·{" "}
            {state.adBlockStats.blockedTotal.toLocaleString()} blocked
          </span>
        </button>
      </div>

      {/* Browser Chrome */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        {/* Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border)] bg-[var(--surface-elevated)]/60 px-2 pt-2 hide-scrollbar">
          {tabs.map((tab) => {
            const active = tab.id === activeTab.id;
            return (
              <div
                key={tab.id}
                className={`flex min-w-[120px] max-w-[200px] items-center justify-between gap-2 rounded-t-xl border-x border-t px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]"
                    : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveTabId(tab.id);
                    setAddressInput(tab.url);
                    if (tab.url) loadUrl(tab.url, false);
                    else setPreview(null);
                  }}
                  className="truncate flex-1 text-left"
                >
                  {tab.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleCloseTab(tab.id)}
                  aria-label="Close tab"
                  className="text-[var(--fg-muted)] hover:text-[var(--fg)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={handleNewTab}
            aria-label="New tab"
            className="mb-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)] focus-ring"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Address Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadUrl(addressInput);
          }}
          className="flex items-center gap-2 border-b border-[var(--border)] p-3"
        >
          <button
            type="button"
            onClick={handleBack}
            disabled={activeTab.historyIndex <= 0}
            aria-label="Back"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] disabled:opacity-30 focus-ring"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleForward}
            disabled={activeTab.historyIndex >= activeTab.history.length - 1}
            aria-label="Forward"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] disabled:opacity-30 focus-ring"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => activeTab.url && loadUrl(activeTab.url, false)}
            aria-label="Reload"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] focus-ring"
          >
            <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          <input
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            placeholder="https://www.amazon.de/gp/video/storefront"
            className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 font-mono text-xs text-[var(--fg)] placeholder:text-[var(--fg-muted)] md:text-sm focus-ring"
          />

          <button
            type="submit"
            className="h-11 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0 focus-ring"
          >
            Go
          </button>
        </form>

        {/* Viewport */}
        <div className="min-h-[380px] p-5 md:p-6">
          {loading ? (
            <div className="flex min-h-[320px] items-center justify-center gap-3 text-sm text-[var(--fg-muted)]">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Scanning page and applying ad-block filters…</span>
            </div>
          ) : errorMsg ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
              {errorMsg}
            </div>
          ) : preview ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-[var(--fg-muted)]">
                    {preview.hostname}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[var(--fg)]">
                    {preview.title}
                  </h2>
                  {preview.blockedRequests.length > 0 && (
                    <p className="mt-2 text-xs text-emerald-400">
                      Blocked trackers: {preview.blockedRequests.join(", ")}
                    </p>
                  )}
                </div>
                <a
                  href={preview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0 focus-ring"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>
                    {preview.drmProtected
                      ? "Open Kiosk Window"
                      : "Open External"}
                  </span>
                </a>
              </div>

              {preview.drmProtected ? (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6">
                  <h3 className="font-display text-base font-semibold text-[var(--fg)]">
                    Protected DRM Streaming Platform
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--fg-muted)]">
                    {preview.summary} On Raspberry Pi OS, Pi-Hub launches this
                    site with Chromium Widevine support and your ad-block hosts
                    list active at the system level.
                  </p>
                </div>
              ) : preview.videos.length > 0 ? (
                <div className="space-y-3">
                  <h3 className="font-display text-base font-semibold text-[var(--fg)]">
                    Detected Direct Video Streams
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {preview.videos.map((vUrl) => (
                      <button
                        key={vUrl}
                        type="button"
                        onClick={() =>
                          playMedia({
                            id: `web-${vUrl.slice(-16)}`,
                            title: preview.title,
                            subtitle: preview.hostname,
                            source: "stream",
                            mediaType: "video",
                            url: vUrl,
                            duration: 0,
                          })
                        }
                        className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left hover:border-[var(--accent)] focus-ring"
                      >
                        <Play className="h-5 w-5 shrink-0 text-[var(--accent)]" />
                        <span className="truncate font-mono text-xs text-[var(--fg)]">
                          {vUrl}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : preview.youtubeId ? (
                <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-black">
                  <div className="aspect-video w-full">
                    {playerExpanded ? (
                      <div className="flex h-full items-center justify-center text-sm text-white/70">
                        Playing in theater mode
                      </div>
                    ) : (
                      <YouTubePlayer
                        videoId={preview.youtubeId}
                        title={preview.title}
                        attachControls
                      />
                    )}
                  </div>
                </div>
              ) : preview.embedAllowed ? (
                <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-black">
                  <iframe
                    src={preview.url}
                    title={preview.title}
                    sandbox="allow-scripts allow-forms allow-presentation allow-popups"
                    referrerPolicy="no-referrer"
                    className="h-[460px] w-full border-0 bg-white"
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 space-y-3">
                  <p className="text-sm leading-relaxed text-[var(--fg)]">
                    {preview.summary ||
                      "This website restricts embedded framing inside other apps."}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Click “Open External” above to view and play media in a
                    standalone window.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-lg font-semibold text-[var(--fg)]">
                  Streaming Bookmarks
                </h2>
                <button
                  type="button"
                  onClick={() => setBookmarkFormOpen((v) => !v)}
                  className="flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-xs font-medium text-[var(--fg)] hover:border-[var(--accent)]/60 whitespace-nowrap shrink-0 focus-ring"
                >
                  <BookmarkPlus className="h-4 w-4" />
                  <span>Add Bookmark</span>
                </button>
              </div>

              {bookmarkFormOpen && (
                <form
                  onSubmit={handleAddBookmark}
                  className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:flex-row"
                >
                  <input
                    type="text"
                    required
                    value={bmTitle}
                    onChange={(e) => setBmTitle(e.target.value)}
                    placeholder="Site title"
                    className="h-11 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--fg)] sm:w-44 focus-ring"
                  />
                  <input
                    type="text"
                    required
                    value={bmUrl}
                    onChange={(e) => setBmUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="h-11 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs text-[var(--fg)] focus-ring"
                  />
                  <button
                    type="submit"
                    className="h-11 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-white whitespace-nowrap shrink-0 focus-ring"
                  >
                    Save
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {state.bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 transition-colors hover:border-[var(--accent)]/50"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs text-[var(--fg-muted)]">
                          {bm.category}
                          {bm.drmProtected ? " · DRM Kiosk" : ""}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeBookmark(bm.id)}
                          aria-label={`Remove ${bm.title}`}
                          className="text-[var(--fg-muted)] hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <h3 className="mt-1 font-display text-base font-semibold text-[var(--fg)]">
                        {bm.title}
                      </h3>
                      {bm.note && (
                        <p className="mt-1 text-xs leading-relaxed text-[var(--fg-muted)]">
                          {bm.note}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => loadUrl(bm.url)}
                        className="h-10 flex-1 rounded-lg bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--fg)] hover:bg-[var(--accent)] hover:text-white transition-colors focus-ring"
                      >
                        Open in Hub
                      </button>
                      <a
                        href={bm.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] focus-ring"
                        aria-label={`Open ${bm.title} in new window`}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
