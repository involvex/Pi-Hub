import { useState } from "react";
import { Plus, Puzzle, Trash2 } from "lucide-react";
import type { PluginManifest } from "../types/pihub";
import { usePiHub } from "../context/PiHubContext";

export function PluginsView() {
  const { state, updatePlugin, installPlugin, deletePlugin } = usePiHub();
  const [showCreator, setShowCreator] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [author, setAuthor] = useState("");
  const [hookSlot, setHookSlot] =
    useState<PluginManifest["hookSlot"]>("home-tile");
  const [shortcutUrl, setShortcutUrl] = useState("");

  if (!state) return null;

  const handleInstall = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await installPlugin({
      name,
      description,
      author: author || "Local Author",
      category: "Shortcuts",
      hookSlot,
      shortcutUrl: shortcutUrl || undefined,
      config: { label: name },
    });
    if (ok) {
      setName("");
      setDescription("");
      setAuthor("");
      setShortcutUrl("");
      setShowCreator(false);
    }
  };

  return (
    <div className="pihub-view space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--fg)] md:text-3xl">
            Plugins & Extensions
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Enable built-in playback enhancements or register custom shortcut
            extensions that hook straight into Pi-Hub.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreator((v) => !v)}
          className="flex h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0 focus-ring"
        >
          <Plus className="h-4 w-4" />
          <span>Install Custom Plugin</span>
        </button>
      </div>

      {showCreator && (
        <form
          onSubmit={handleInstall}
          className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <h2 className="font-display text-base font-semibold">
            Create Extension Manifest
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Extension name (e.g. Jellyfin Web)"
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)] focus-ring"
            />
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author"
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)] focus-ring"
            />
          </div>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description of what this plugin adds"
            className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)] focus-ring"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={hookSlot}
              onChange={(e) =>
                setHookSlot(e.target.value as PluginManifest["hookSlot"])
              }
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--fg)] focus-ring"
            >
              <option value="home-tile">Hook: Home Quick-Launch Tile</option>
              <option value="player-tool">Hook: Player Toolbar</option>
              <option value="overlay">Hook: Visual Overlay</option>
              <option value="settings">Hook: Settings Utility</option>
            </select>
            <input
              type="text"
              value={shortcutUrl}
              onChange={(e) => setShortcutUrl(e.target.value)}
              placeholder="Optional target URL (https://...)"
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 font-mono text-xs text-[var(--fg)] focus-ring"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreator(false)}
              className="h-10 rounded-xl border border-[var(--border)] px-4 text-sm text-[var(--fg-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white"
            >
              Install Plugin
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {state.plugins.map((plugin) => (
          <article
            key={plugin.id}
            className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--accent)]/40"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Puzzle
                    className={`h-5 w-5 shrink-0 ${
                      plugin.enabled
                        ? "text-[var(--accent)]"
                        : "text-[var(--fg-muted)]"
                    }`}
                  />
                  <h3 className="truncate font-display text-base font-semibold text-[var(--fg)]">
                    {plugin.name}
                  </h3>
                </div>
                <span className="font-mono text-xs text-[var(--fg-muted)] shrink-0">
                  v{plugin.version}
                </span>
              </div>

              <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
                {plugin.description}
              </p>

              <p className="mt-3 text-xs text-[var(--fg-muted)]">
                {plugin.category} · {plugin.author} · Slot: {plugin.hookSlot}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={() =>
                  updatePlugin(plugin.id, { enabled: !plugin.enabled })
                }
                className={`h-10 rounded-xl px-4 text-xs font-semibold transition-colors focus-ring ${
                  plugin.enabled
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--fg)] hover:border-[var(--accent)]/60"
                }`}
              >
                {plugin.enabled ? "Enabled" : "Enable"}
              </button>

              {!plugin.builtIn && (
                <button
                  type="button"
                  onClick={() => deletePlugin(plugin.id)}
                  aria-label={`Uninstall ${plugin.name}`}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-rose-400 focus-ring"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
