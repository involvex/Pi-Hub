import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Globe,
  HardDrive,
  Home,
  Pause,
  Play,
  Radio,
  RotateCcw,
  RotateCw,
  Send,
  Volume2,
  VolumeX,
  Youtube,
} from "lucide-react";
import { usePiHub } from "../context/PiHubContext";
import { SafeImage } from "../components/SafeImage";
import { copyText, formatDuration } from "../utils/format";

export function RemoteView() {
  const {
    network,
    sessionCode,
    wsConnected,
    isStandaloneRemote,
    playback,
    sendRemoteCommand,
    notify,
  } = usePiHub();

  const [qrUrl, setQrUrl] = useState("");
  const [ytInput, setYtInput] = useState("");

  const remoteBase =
    network?.httpsOrigin || network?.origin || window.location.origin;
  const remoteUrl = `${remoteBase}/remote?session=${encodeURIComponent(sessionCode)}`;

  useEffect(() => {
    if (isStandaloneRemote) return;
    fetch(`/api/qr?text=${encodeURIComponent(remoteUrl)}`)
      .then((r) => r.json())
      .then((d: { dataUrl?: string }) => {
        if (d.dataUrl) setQrUrl(d.dataUrl);
      })
      .catch(() => {});
  }, [isStandaloneRemote, remoteUrl]);

  const handleCastYouTube = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ytInput.trim()) return;
    sendRemoteCommand({ type: "load-youtube", value: ytInput.trim() });
    setYtInput("");
    notify("Sent YouTube video to TV screen.", "success");
  };

  const handleCopy = async () => {
    const ok = await copyText(remoteUrl);
    notify(
      ok ? "Remote link copied." : "Could not copy link.",
      ok ? "success" : "error",
    );
  };

  const media = playback.activeMedia;

  const controllerPad = (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
      {/* Now Playing */}
      <div className="flex items-center gap-3.5 border-b border-[var(--border)] pb-4">
        <SafeImage
          src={media?.coverUrl}
          alt={media?.title || "Nothing playing"}
          className="h-14 w-20 shrink-0 rounded-xl object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-semibold text-[var(--fg)]">
            {media?.title || "Pi-Hub Ready"}
          </p>
          <p className="truncate text-xs text-[var(--fg-muted)] tabular-nums">
            {media
              ? `${media.channel || media.source} · ${formatDuration(playback.currentTime)}`
              : "Select media or use launcher"}
          </p>
        </div>
        <span className="text-xs font-medium text-[var(--fg-muted)]">
          {wsConnected ? "Synced" : "Connecting"}
        </span>
      </div>

      {/* Primary Transport */}
      <div className="grid grid-cols-3 items-center gap-3">
        <button
          type="button"
          onClick={() =>
            sendRemoteCommand({ type: "seek-relative", value: -10 })
          }
          className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--fg)] active:scale-95 focus-ring"
          aria-label="Back 10 seconds"
        >
          <RotateCcw className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => sendRemoteCommand({ type: "toggle-play" })}
          className="flex h-16 items-center justify-center rounded-2xl bg-[var(--accent)] text-white shadow-lg active:scale-95 focus-ring"
          aria-label={playback.isPlaying ? "Pause" : "Play"}
        >
          {playback.isPlaying ? (
            <Pause className="h-7 w-7 fill-current" />
          ) : (
            <Play className="h-7 w-7 fill-current translate-x-[1px]" />
          )}
        </button>
        <button
          type="button"
          onClick={() =>
            sendRemoteCommand({ type: "seek-relative", value: 10 })
          }
          className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--fg)] active:scale-95 focus-ring"
          aria-label="Forward 10 seconds"
        >
          <RotateCw className="h-5 w-5" />
        </button>
      </div>

      {/* Tactile D-Pad */}
      <div className="grid grid-cols-3 gap-2.5 px-6">
        <div />
        <button
          type="button"
          onClick={() => sendRemoteCommand({ type: "dpad", value: "up" })}
          aria-label="Up / Volume Up"
          className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] active:bg-[var(--surface-elevated)] focus-ring"
        >
          <ChevronUp className="h-6 w-6" />
        </button>
        <div />

        <button
          type="button"
          onClick={() => sendRemoteCommand({ type: "dpad", value: "left" })}
          aria-label="Left / Back 10s"
          className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] active:bg-[var(--surface-elevated)] focus-ring"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <button
          type="button"
          onClick={() => sendRemoteCommand({ type: "dpad", value: "ok" })}
          className="flex h-14 items-center justify-center rounded-2xl bg-[var(--surface-elevated)] font-display text-sm font-bold text-[var(--fg)] active:bg-[var(--accent)] active:text-white focus-ring"
        >
          OK
        </button>
        <button
          type="button"
          onClick={() => sendRemoteCommand({ type: "dpad", value: "right" })}
          aria-label="Right / Forward 10s"
          className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] active:bg-[var(--surface-elevated)] focus-ring"
        >
          <ChevronRight className="h-6 w-6" />
        </button>

        <button
          type="button"
          onClick={() => sendRemoteCommand({ type: "dpad", value: "back" })}
          aria-label="Back"
          className="flex h-12 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] active:text-[var(--fg)] focus-ring"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => sendRemoteCommand({ type: "dpad", value: "down" })}
          aria-label="Down / Volume Down"
          className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] active:bg-[var(--surface-elevated)] focus-ring"
        >
          <ChevronDown className="h-6 w-6" />
        </button>
        <button
          type="button"
          onClick={() => sendRemoteCommand({ type: "dpad", value: "home" })}
          aria-label="Home"
          className="flex h-12 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] active:text-[var(--fg)] focus-ring"
        >
          <Home className="h-5 w-5" />
        </button>
      </div>

      {/* Volume */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => sendRemoteCommand({ type: "toggle-mute" })}
          aria-label={playback.muted ? "Unmute" : "Mute"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] focus-ring"
        >
          {playback.muted ? (
            <VolumeX className="h-5 w-5" />
          ) : (
            <Volume2 className="h-5 w-5" />
          )}
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={playback.muted ? 0 : playback.volume}
          onChange={(e) =>
            sendRemoteCommand({
              type: "set-volume",
              value: Number(e.target.value),
            })
          }
          className="pihub-slider flex-1"
          aria-label="TV Volume"
        />
        <span className="w-10 text-right font-mono text-xs text-[var(--fg-muted)] tabular-nums">
          {playback.muted ? 0 : playback.volume}%
        </span>
      </div>

      {/* Quick App Switch */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { id: "youtube", label: "YT", icon: Youtube },
          { id: "ard", label: "ARD", icon: Radio },
          { id: "browser", label: "Web", icon: Globe },
          { id: "library", label: "Lib", icon: HardDrive },
        ].map((app) => {
          const Icon = app.icon;
          return (
            <button
              key={app.id}
              type="button"
              onClick={() =>
                sendRemoteCommand({ type: "navigate", value: app.id })
              }
              className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[11px] font-medium text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--fg)] focus-ring"
            >
              <Icon className="h-4 w-4" />
              <span>{app.label}</span>
            </button>
          );
        })}
      </div>

      {/* Cast YouTube URL */}
      <form onSubmit={handleCastYouTube} className="flex gap-2">
        <input
          type="text"
          value={ytInput}
          onChange={(e) => setYtInput(e.target.value)}
          placeholder="Cast YouTube URL to TV…"
          className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus-ring"
        />
        <button
          type="submit"
          aria-label="Send to TV"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white focus-ring"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );

  if (isStandaloneRemote) {
    return (
      <div className="pihub-view flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] p-4">
        <p className="mb-4 font-display text-xl font-bold tracking-tight text-[var(--fg)]">
          Pi-Hub Remote
        </p>
        {controllerPad}
      </div>
    );
  }

  return (
    <div className="pihub-view space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--fg)] md:text-3xl">
          Mobile Remote
        </h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Scan the QR code with your phone—or open the link in another tab—to
          control Pi-Hub live over WebSocket.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <div className="space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center md:p-8">
          <div className="mx-auto flex max-w-xs flex-col items-center">
            {qrUrl ? (
              <img
                src={qrUrl}
                alt="QR code to open Pi-Hub Mobile Remote"
                className="h-52 w-52 rounded-2xl bg-white p-3 shadow-lg"
              />
            ) : (
              <div className="h-52 w-52 rounded-2xl bg-[var(--surface-elevated)]" />
            )}
            <p className="mt-5 font-display text-lg font-semibold text-[var(--fg)]">
              Pair Your Phone
            </p>
            <p className="mt-1 text-xs text-[var(--fg-muted)] tabular-nums">
              Session <span className="font-mono">{sessionCode}</span> ·{" "}
              {playback.connectedRemotes} connected
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-left">
            <code className="flex-1 truncate text-xs text-[var(--fg)]">
              {remoteUrl}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]"
              aria-label="Copy remote link"
            >
              <Copy className="h-4 w-4" />
            </button>
          </div>

          <a
            href={remoteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white hover:opacity-90 focus-ring"
          >
            Open Remote App in New Tab
          </a>
        </div>

        <div>{controllerPad}</div>
      </div>
    </div>
  );
}
