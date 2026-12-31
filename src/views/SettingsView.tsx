import { useState } from "react";
import { Moon, Plus, Sun, Trash2 } from "lucide-react";
import type { AppRoute, ThemePreset } from "../types/pihub";
import { usePiHub } from "../context/PiHubContext";

const THEME_OPTIONS: Array<{
  id: ThemePreset;
  name: string;
  desc: string;
  swatch: string;
  bgPreview: string;
  isLight?: boolean;
}> = [
  {
    id: "obsidian",
    name: "Obsidian Cinema",
    desc: "Deep dark + Raspberry signal",
    swatch: "#e11d48",
    bgPreview: "#0a0b0e",
  },
  {
    id: "emerald",
    name: "Midnight Emerald",
    desc: "Dark forest slate + Emerald",
    swatch: "#10b981",
    bgPreview: "#070c0a",
  },
  {
    id: "amber",
    name: "Cinema Amber",
    desc: "Warm dark room + Tube amber",
    swatch: "#f59e0b",
    bgPreview: "#0c0a08",
  },
  {
    id: "cobalt",
    name: "Studio Cobalt",
    desc: "Cool slate + Electric blue",
    swatch: "#3b82f6",
    bgPreview: "#080a10",
  },
  {
    id: "daylight",
    name: "Daylight",
    desc: "Crisp light surface",
    swatch: "#e11d48",
    bgPreview: "#f5f6f8",
    isLight: true,
  },
];

const ACCENT_SWATCHES = [
  "#e11d48",
  "#10b981",
  "#f59e0b",
  "#3b82f6",
  "#8b5cf6",
  "#f97316",
];

const STARTUP_ROUTES: Array<{ id: AppRoute; label: string }> = [
  { id: "home", label: "Home Hub & Continue Watching" },
  { id: "youtube", label: "YouTube" },
  { id: "ard", label: "ARD Mediathek" },
  { id: "browser", label: "Web Browser" },
  { id: "library", label: "Offline Library" },
  { id: "files", label: "File Browser & SFTP" },
];

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[var(--fg)]">{title}</p>
        <p className="text-xs text-[var(--fg-muted)]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`pihub-toggle relative h-8 w-14 shrink-0 rounded-full border transition-colors focus-ring ${
          checked
            ? "border-[var(--accent)] bg-[var(--accent)]"
            : "border-[var(--border)] bg-[var(--surface-elevated)]"
        }`}
      >
        <span
          className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-7" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsView() {
  const { state, adBlockDefaultsCount, updateSettings, notify } = usePiHub();
  const [domainInput, setDomainInput] = useState("");

  if (!state) return null;
  const { settings } = state;

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = domainInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .split("/")[0];
    if (!cleaned || settings.customBlockedDomains.includes(cleaned)) return;
    await updateSettings({
      customBlockedDomains: [...settings.customBlockedDomains, cleaned],
    });
    setDomainInput("");
    notify(`Added ${cleaned} to ad-block list.`, "success");
  };

  return (
    <div className="pihub-view space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--fg)] md:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Customize themes, dark mode, startup behavior, ad-blocking filters,
          and playback defaults.
        </p>
      </div>

      {/* Appearance & Themes */}
      <section className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold">
              Appearance & Theme
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Changes apply immediately and persist across restarts.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              updateSettings({
                darkMode: !settings.darkMode,
                themePreset: settings.darkMode ? "daylight" : "obsidian",
              })
            }
            className="flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 text-xs font-semibold text-[var(--fg)] focus-ring"
          >
            {settings.darkMode ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
            <span>{settings.darkMode ? "Dark Mode" : "Light Mode"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {THEME_OPTIONS.map((t) => {
            const active = settings.themePreset === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  updateSettings({
                    themePreset: t.id,
                    darkMode: !t.isLight,
                    customAccent: t.swatch,
                  })
                }
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-colors focus-ring ${
                  active
                    ? "border-[var(--accent)] bg-[var(--surface-elevated)]"
                    : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)]/50"
                }`}
              >
                <div
                  className="flex h-10 w-full items-center justify-end rounded-lg border border-black/15 p-2"
                  style={{ backgroundColor: t.bgPreview }}
                >
                  <span
                    className="h-4 w-4 rounded-full"
                    style={{ backgroundColor: t.swatch }}
                  />
                </div>
                <p className="mt-3 font-display text-sm font-semibold text-[var(--fg)]">
                  {t.name}
                </p>
                <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                  {t.desc}
                </p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-5 pt-2 md:grid-cols-2">
          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">
              Accent Color
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateSettings({ customAccent: hex })}
                  aria-label={`Set accent color ${hex}`}
                  className={`h-10 w-10 rounded-full border-2 transition-transform hover:scale-110 focus-ring ${
                    settings.customAccent.toLowerCase() === hex
                      ? "border-[var(--fg)]"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={settings.customAccent}
                onChange={(e) =>
                  updateSettings({ customAccent: e.target.value })
                }
                aria-label="Custom accent color picker"
                className="h-10 w-12 cursor-pointer rounded-lg border border-[var(--border)] bg-transparent p-0.5"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--fg-muted)]">
              Interface Scale
            </span>
            <div className="flex items-center gap-2">
              {(["touch", "tv"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateSettings({ density: mode })}
                  className={`h-10 flex-1 rounded-xl border text-xs font-semibold transition-colors focus-ring ${
                    settings.density === mode
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  {mode === "touch"
                    ? "Touchscreen (Standard)"
                    : "10-Foot TV (Larger)"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Startup Options */}
      <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 md:p-6">
        <div className="border-b border-[var(--border)] pb-4">
          <h2 className="font-display text-lg font-semibold">
            Startup Options
          </h2>
          <p className="text-xs text-[var(--fg-muted)]">
            Choose the screen Pi-Hub opens and whether the TV page requests
            browser fullscreen. Boot kiosk install is separate from these
            toggles.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs text-[var(--fg-muted)]">
            <span>Device Display Name</span>
            <input
              type="text"
              value={settings.deviceName}
              onChange={(e) => updateSettings({ deviceName: e.target.value })}
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)] focus-ring"
            />
          </label>
          <label className="space-y-1.5 text-xs text-[var(--fg-muted)]">
            <span>Default Startup Screen</span>
            <select
              value={settings.startupRoute}
              onChange={(e) =>
                updateSettings({ startupRoute: e.target.value as AppRoute })
              }
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--fg)] focus-ring"
            >
              {STARTUP_ROUTES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="divide-y divide-[var(--border)]">
          <ToggleRow
            title="Resume Last Played on Launch"
            description="Preloads your most recent Continue Watching item into the docked player bar."
            checked={settings.resumeLastMedia}
            onChange={(v) => updateSettings({ resumeLastMedia: v })}
          />
          <ToggleRow
            title="Request Browser Fullscreen"
            description="Ask the TV browser to enter fullscreen, retrying on the first tap or key press if needed. Chromium --kiosk already hides the browser chrome."
            checked={settings.autoFullscreen}
            onChange={(v) => updateSettings({ autoFullscreen: v })}
          />
          <ToggleRow
            title="Remember LAN Sharing Preference"
            description="Saved preference. SMB, WebDAV, and HTTP sharing stay under Pi OS control."
            checked={settings.startLanShareOnBoot}
            onChange={(v) => updateSettings({ startLanShareOnBoot: v })}
          />
          <ToggleRow
            title="Remember SFTP Preference"
            description="Saved preference. SSH/SFTP access stays under Pi OS control."
            checked={settings.startSftpOnBoot}
            onChange={(v) => updateSettings({ startSftpOnBoot: v })}
          />
          <ToggleRow
            title="Remember Torrent Preference"
            description="Saved preference. Torrent services stay under Pi OS control."
            checked={settings.startTorrentOnBoot}
            onChange={(v) => updateSettings({ startTorrentOnBoot: v })}
          />
        </div>
      </section>

      {/* Ad Blocker Rules */}
      <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 md:p-6">
        <div className="border-b border-[var(--border)] pb-4">
          <h2 className="font-display text-lg font-semibold">
            Browser Ad Blocker & Filter Rules
          </h2>
          <p className="text-xs text-[var(--fg-muted)] tabular-nums">
            {adBlockDefaultsCount} built-in tracker domains active ·{" "}
            {settings.customBlockedDomains.length} custom rules
          </p>
        </div>

        <ToggleRow
          title="Enable Domain-Level Ad & Tracker Blocking"
          description="Filters ad networks and analytics trackers across browser previews."
          checked={settings.adBlockerEnabled}
          onChange={(v) => updateSettings({ adBlockerEnabled: v })}
        />

        <form onSubmit={handleAddDomain} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="Block domain (e.g. ads.example.com)"
            className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 font-mono text-xs text-[var(--fg)] focus-ring"
          />
          <button
            type="submit"
            className="flex h-11 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white whitespace-nowrap shrink-0 focus-ring"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </form>

        {settings.customBlockedDomains.length > 0 && (
          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--bg)]">
            {settings.customBlockedDomains.map((dom) => (
              <div
                key={dom}
                className="flex items-center justify-between px-4 py-2.5"
              >
                <span className="font-mono text-xs text-[var(--fg)]">
                  {dom}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      customBlockedDomains:
                        settings.customBlockedDomains.filter((d) => d !== dom),
                    })
                  }
                  aria-label={`Remove ${dom}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-rose-400 focus-ring"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Playback Preferences */}
      <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 md:p-6">
        <h2 className="border-b border-[var(--border)] pb-4 font-display text-lg font-semibold">
          Playback Preferences
        </h2>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--fg-muted)]">
              Default Startup Volume
            </span>
            <span className="font-mono text-[var(--fg)] tabular-nums">
              {settings.defaultVolume}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={settings.defaultVolume}
            onChange={(e) =>
              updateSettings({ defaultVolume: Number(e.target.value) })
            }
            className="pihub-slider w-full"
          />
        </div>

        <div className="divide-y divide-[var(--border)]">
          <ToggleRow
            title="Hardware Video Decode Hint"
            description="Saved preference. Chromium uses its own GPU settings for playback."
            checked={settings.hardwareDecodeHint}
            onChange={(v) => updateSettings({ hardwareDecodeHint: v })}
          />
          <ToggleRow
            title="Auto-Skip Intros When Available"
            description="Enables quick skip presets for long documentaries and YouTube videos."
            checked={settings.autoSkipIntros}
            onChange={(v) => updateSettings({ autoSkipIntros: v })}
          />
        </div>
      </section>
    </div>
  );
}
