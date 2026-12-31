import { useState } from "react";
import { Maximize2, Play, Plus, Trash2 } from "lucide-react";
import { usePiHub } from "../context/PiHubContext";
import { SafeImage } from "../components/SafeImage";
import { YouTubePlayer } from "../components/YouTubePlayer";
import { extractYouTubeIdClient, formatDuration } from "../utils/format";

export function YouTubeView() {
  const {
    state,
    playMedia,
    addToYouTubeQueue,
    removeFromYouTubeQueue,
    notify,
    playerExpanded,
  } = usePiHub();
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [activeId, setActiveId] = useState<string>(
    state?.youtubeQueue[0]?.youtubeId || "LXb3EKWsInQ",
  );
  const [submitting, setSubmitting] = useState(false);

  if (!state) return null;

  const activeItem =
    state.youtubeQueue.find((q) => q.youtubeId === activeId) ?? null;

  const handlePlayInput = async (saveToQueue: boolean) => {
    const id = extractYouTubeIdClient(urlInput);
    if (!id) {
      notify("Enter a valid YouTube link or 11-character video ID.", "error");
      return;
    }
    setActiveId(id);
    if (saveToQueue) {
      setSubmitting(true);
      await addToYouTubeQueue(urlInput, titleInput || undefined);
      setSubmitting(false);
    }
    setUrlInput("");
    setTitleInput("");
  };

  return (
    <div className="pihub-view space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--fg)] md:text-3xl">
            YouTube
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Full YouTube IFrame player with privacy-enhanced embeds and theater
            playback.
          </p>
        </div>
      </div>

      {/* Add / Load URL Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handlePlayInput(true);
        }}
        className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row"
      >
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Paste YouTube URL or video ID (e.g. https://youtu.be/LXb3EKWsInQ)"
          className="h-12 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus-ring"
        />
        <input
          type="text"
          value={titleInput}
          onChange={(e) => setTitleInput(e.target.value)}
          placeholder="Optional title"
          className="h-12 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] sm:w-48 focus-ring"
        />
        <button
          type="submit"
          disabled={submitting}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0 focus-ring"
        >
          <Plus className="h-4 w-4" />
          <span>Play & Save</span>
        </button>
      </form>

      {/* Active Embedded Player */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="aspect-video w-full bg-black">
          {playerExpanded ? (
            <div className="flex h-full items-center justify-center text-sm text-white/70">
              Playing in theater mode
            </div>
          ) : (
            <YouTubePlayer
              videoId={activeId}
              title={activeItem?.title || "YouTube video"}
              attachControls
            />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 md:p-5">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-semibold text-[var(--fg)]">
              {activeItem?.title || `YouTube Video (${activeId})`}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--fg-muted)] tabular-nums">
              {activeItem?.channel || "Embedded Stream"}
              {activeItem?.duration
                ? ` · ${formatDuration(activeItem.duration)}`
                : ""}
              {" · YouTube embed"}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              playMedia(
                {
                  id: `yt-${activeId}`,
                  title: activeItem?.title || `YouTube (${activeId})`,
                  source: "youtube",
                  mediaType: "video",
                  youtubeId: activeId,
                  url: `https://www.youtube-nocookie.com/embed/${activeId}`,
                  coverUrl:
                    activeItem?.coverUrl ||
                    `https://i.ytimg.com/vi/${activeId}/hqdefault.jpg`,
                  duration: activeItem?.duration || 0,
                  channel: activeItem?.channel || "YouTube",
                },
                true,
              )
            }
            className="flex h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 text-sm font-medium text-[var(--fg)] hover:border-[var(--accent)]/60 whitespace-nowrap shrink-0 focus-ring"
          >
            <Maximize2 className="h-4 w-4" />
            <span>Open Theater</span>
          </button>
        </div>
      </section>

      {/* Saved Queue */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-xl font-semibold text-[var(--fg)]">
            Saved Queue
          </h2>
          <span className="text-xs text-[var(--fg-muted)] tabular-nums">
            {state.youtubeQueue.length} videos
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.youtubeQueue.map((item) => {
            const isSelected = item.youtubeId === activeId;
            return (
              <article
                key={item.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-[var(--surface)] transition-colors ${
                  isSelected
                    ? "border-[var(--accent)]"
                    : "border-[var(--border)] hover:border-[var(--accent)]/50"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(item.youtubeId)}
                  className="relative aspect-video w-full overflow-hidden bg-black text-left focus-ring"
                >
                  <SafeImage
                    src={item.coverUrl}
                    alt={item.title}
                    fallbackTitle={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <span
                    className={`pihub-play-fab absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-full text-white backdrop-blur-sm ${
                      isSelected
                        ? "bg-[var(--accent)]"
                        : "bg-black/70 group-hover:bg-[var(--accent)]"
                    }`}
                  >
                    <Play className="h-4 w-4 fill-current translate-x-[1px]" />
                  </span>
                </button>
                <div className="flex items-start justify-between gap-2 p-4">
                  <button
                    type="button"
                    onClick={() => setActiveId(item.youtubeId)}
                    className="min-w-0 flex-1 text-left focus-ring rounded"
                  >
                    <h3 className="truncate font-display text-sm font-semibold text-[var(--fg)]">
                      {item.title}
                    </h3>
                    <p className="mt-1 truncate text-xs text-[var(--fg-muted)] tabular-nums">
                      {item.channel}
                      {item.duration > 0
                        ? ` · ${formatDuration(item.duration)}`
                        : ""}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromYouTubeQueue(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-rose-400 focus-ring"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
