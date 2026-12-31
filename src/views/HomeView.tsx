import {
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  HardDrive,
  Play,
  Puzzle,
  Radio,
  Settings,
  Smartphone,
  Trash2,
  Youtube,
} from "lucide-react";
import { usePiHub } from "../context/PiHubContext";
import { SafeImage } from "../components/SafeImage";
import { HardwareMonitorWidget } from "../components/HardwareMonitorWidget";
import { formatDuration, formatRelativeDate } from "../utils/format";
import type { AppRoute } from "../types/pihub";

const QUICK_APPS: Array<{
  route: AppRoute;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    route: "youtube",
    label: "YouTube",
    desc: "Privacy-enhanced embeds",
    icon: Youtube,
  },
  {
    route: "ard",
    label: "ARD Mediathek",
    desc: "Live & on-demand TV",
    icon: Radio,
  },
  {
    route: "browser",
    label: "Web Browser",
    desc: "Ad-blocking & bookmarks",
    icon: Globe,
  },
  {
    route: "library",
    label: "Offline Library",
    desc: "Local audio & video",
    icon: HardDrive,
  },
  {
    route: "files",
    label: "Files & SFTP",
    desc: "Vault & LAN sharing",
    icon: FolderOpen,
  },
  {
    route: "torrents",
    label: "Torrents",
    desc: "Transfer queue",
    icon: Download,
  },
  {
    route: "remote",
    label: "Mobile Remote",
    desc: "QR phone controller",
    icon: Smartphone,
  },
  {
    route: "plugins",
    label: "Plugins",
    desc: "Extensions & widgets",
    icon: Puzzle,
  },
  {
    route: "settings",
    label: "Settings",
    desc: "Themes & startup",
    icon: Settings,
  },
];

export function HomeView() {
  const { state, playMedia, setActiveRoute, removeHistoryItem } = usePiHub();
  if (!state) return null;

  const hero = state.continueWatching[0] ?? null;
  const recent = state.continueWatching;
  const homePlugins = state.plugins.filter(
    (p) => p.enabled && p.hookSlot === "home-tile",
  );

  return (
    <div className="pihub-view space-y-10">
      {/* Featured Cinema Hero */}
      {hero && (
        <section className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[#0c0e13] md:rounded-3xl">
          <div className="relative aspect-[16/10] w-full sm:aspect-[16/8] lg:aspect-[21/8]">
            <SafeImage
              src={hero.coverUrl}
              alt={hero.title}
              fallbackTitle={hero.title}
              className="h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/30 to-transparent"
            />

            <div className="absolute inset-x-0 bottom-0 p-5 md:p-10">
              <p className="text-xs font-medium text-white/75">
                Continue Watching
                {hero.channel ? ` · ${hero.channel}` : ""}
                {hero.duration > 0 ? ` · ${formatDuration(hero.duration)}` : ""}
              </p>
              <h1 className="mt-2 max-w-2xl font-display text-2xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                {hero.title}
              </h1>
              {hero.description && (
                <p className="mt-2 hidden max-w-xl text-sm leading-relaxed text-white/80 sm:block">
                  {hero.description}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => playMedia(hero, true)}
                  className="flex h-12 items-center gap-2.5 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white transition-transform hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0 focus-ring"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>
                    {hero.progress && hero.progress > 15
                      ? "Resume"
                      : "Play Now"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRoute("youtube")}
                  className="flex h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 text-sm font-medium text-white backdrop-blur-md transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 focus-ring"
                >
                  <span>Browse YouTube</span>
                </button>
              </div>
            </div>
          </div>

          {hero.duration > 0 && hero.progress ? (
            <div className="h-1 w-full bg-white/10">
              <div
                className="h-full bg-[var(--accent)]"
                style={{
                  width: `${Math.min(100, (hero.progress / hero.duration) * 100)}%`,
                }}
              />
            </div>
          ) : null}
        </section>
      )}

      {/* Real-Time Raspberry Pi Hardware Monitor */}
      <HardwareMonitorWidget onOpenLibrary={() => setActiveRoute("library")} />

      {/* Quick Launch Apps */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--fg)] md:text-2xl">
            Quick Apps
          </h2>
          <span className="text-xs text-[var(--fg-muted)]">
            {state.settings.deviceName}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {QUICK_APPS.map((app) => {
            const Icon = app.icon;
            return (
              <button
                key={app.route}
                type="button"
                onClick={() => setActiveRoute(app.route)}
                className="group flex min-h-[112px] touch-manipulation flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left transition-all duration-150 hover:border-[var(--accent)]/60 hover:bg-[var(--surface-elevated)] active:scale-[0.98] focus-ring"
              >
                <Icon className="h-6 w-6 text-[var(--fg-muted)] transition-colors group-hover:text-[var(--accent)]" />
                <div className="mt-4">
                  <p className="font-display text-sm font-semibold text-[var(--fg)]">
                    {app.label}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[var(--fg-muted)]">
                    {app.desc}
                  </p>
                </div>
              </button>
            );
          })}

          {homePlugins.map((plugin) => (
            <a
              key={plugin.id}
              href={plugin.shortcutUrl || "#"}
              target={plugin.shortcutUrl ? "_blank" : undefined}
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!plugin.shortcutUrl) {
                  e.preventDefault();
                  setActiveRoute("plugins");
                }
              }}
              className="group flex min-h-[104px] flex-col justify-between rounded-2xl border border-[var(--accent)]/30 bg-[var(--surface)] p-4 text-left transition-all duration-150 hover:border-[var(--accent)] hover:bg-[var(--surface-elevated)] focus-ring"
            >
              <ExternalLink className="h-6 w-6 text-[var(--accent)]" />
              <div className="mt-4">
                <p className="truncate font-display text-sm font-semibold text-[var(--fg)]">
                  {String(plugin.config.label || plugin.name)}
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--fg-muted)]">
                  Plugin shortcut
                </p>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* Continue Watching Shelf */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--fg)] md:text-2xl">
            Continue Watching
          </h2>
          <span className="text-xs text-[var(--fg-muted)] tabular-nums">
            {recent.length} {recent.length === 1 ? "item" : "items"}
          </span>
        </div>

        {recent.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
            <p className="text-sm text-[var(--fg-muted)]">
              Nothing in your watch history yet. Launch a YouTube video, ARD
              broadcast, or local file to begin.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((item) => {
              const pct =
                item.duration > 0 && item.progress
                  ? Math.min(
                      100,
                      Math.round((item.progress / item.duration) * 100),
                    )
                  : 0;
              return (
                <article
                  key={item.id}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-[var(--accent)]/50"
                >
                  <button
                    type="button"
                    onClick={() => playMedia(item, true)}
                    className="relative aspect-video w-full overflow-hidden bg-black text-left focus-ring"
                  >
                    <SafeImage
                      src={item.coverUrl}
                      alt={item.title}
                      fallbackTitle={item.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent"
                    />
                    <span className="pihub-play-fab absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-sm transition-transform group-hover:scale-105 group-hover:bg-[var(--accent)]">
                      <Play className="h-4 w-4 fill-current translate-x-[1px]" />
                    </span>
                    {pct > 0 && (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                        <div
                          className="h-full bg-[var(--accent)]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </button>

                  <div className="flex flex-1 items-start justify-between gap-3 p-4">
                    <button
                      type="button"
                      onClick={() => playMedia(item, true)}
                      className="min-w-0 flex-1 text-left focus-ring rounded"
                    >
                      <h3 className="truncate font-display text-base font-semibold text-[var(--fg)]">
                        {item.title}
                      </h3>
                      <p className="mt-1 truncate text-xs text-[var(--fg-muted)] tabular-nums">
                        {item.channel || item.source.toUpperCase()}
                        {item.duration > 0
                          ? ` · ${formatDuration(item.duration)}`
                          : ""}
                        {item.lastPlayedAt
                          ? ` · ${formatRelativeDate(item.lastPlayedAt)}`
                          : ""}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => removeHistoryItem(item.id)}
                      aria-label={`Remove ${item.title} from history`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-rose-400 focus-ring"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
