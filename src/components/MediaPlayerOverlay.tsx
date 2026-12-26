import { useEffect, useState } from "react";
import {
  ChevronDown,
  Clock,
  FastForward,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { usePiHub } from "../context/PiHubContext";
import { formatDuration } from "../utils/format";
import { SafeImage } from "./SafeImage";

export function MediaPlayerOverlay() {
  const {
    playback,
    playerExpanded,
    setPlayerExpanded,
    togglePlayPause,
    seekTo,
    seekRelative,
    setVolume,
    toggleMute,
    stopPlayback,
    setSleepTimer,
    adjustSubtitleOffset,
    toggleTheaterMode,
    updatePlaybackClock,
    isPluginEnabled,
    videoRef,
    youtubeIframeRef,
  } = usePiHub();

  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const media = playback.activeMedia;
  const ambientOn = isPluginEnabled("plugin-ambient-glow");
  const sleepPluginOn = isPluginEnabled("plugin-sleep-timer");
  const sponsorSkipOn = isPluginEnabled("plugin-sponsor-skip");
  const subtitleOffsetOn = isPluginEnabled("plugin-subtitle-offset");

  useEffect(() => {
    if (!playback.sleepTimerEndsAt) return;
    const t = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [playback.sleepTimerEndsAt]);

  if (!media) return null;

  const isYouTube = media.source === "youtube" && Boolean(media.youtubeId);
  const youtubeSrc = isYouTube
    ? `https://www.youtube-nocookie.com/embed/${media.youtubeId}?autoplay=1&rel=0&modestbranding=1&enablejsapi=1&start=${Math.floor(playback.currentTime || 0)}`
    : "";

  const sleepRemainingMin = playback.sleepTimerEndsAt
    ? Math.max(0, Math.ceil((playback.sleepTimerEndsAt - nowTick) / 60000))
    : null;

  return (
    <>
      {/* Fullscreen / Expanded Theater Overlay */}
      {playerExpanded && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#060709] text-[#f3f5f8]">
          {/* Subtle Ambient Edge Glow plugin hook */}
          {ambientOn && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-25 blur-3xl transition-opacity duration-500"
              style={{
                background:
                  "radial-gradient(circle at 50% 45%, var(--accent), transparent 62%)",
              }}
            />
          )}

          {/* Top Bar */}
          <div className="relative z-10 flex h-16 items-center justify-between gap-4 border-b border-white/10 px-4 md:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setPlayerExpanded(false)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 hover:text-white focus-ring"
                aria-label="Minimize player"
              >
                <ChevronDown className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate font-display text-base font-semibold md:text-lg">
                  {media.title}
                </p>
                <p className="truncate text-xs text-white/60">
                  {media.channel || media.source.toUpperCase()}
                  {media.subtitle ? ` · ${media.subtitle}` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {sleepPluginOn && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSleepMenuOpen((v) => !v)}
                    className="flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-medium text-white/90 hover:bg-white/10 focus-ring whitespace-nowrap shrink-0"
                  >
                    <Clock className="h-4 w-4" />
                    <span>
                      {sleepRemainingMin !== null
                        ? `${sleepRemainingMin}m`
                        : "Sleep"}
                    </span>
                  </button>
                  {sleepMenuOpen && (
                    <div className="absolute right-0 top-12 z-20 w-44 rounded-xl border border-white/15 bg-[#12151b] p-1.5 shadow-2xl">
                      {[15, 30, 60, 90].map((min) => (
                        <button
                          key={min}
                          type="button"
                          onClick={() => {
                            setSleepTimer(min);
                            setSleepMenuOpen(false);
                          }}
                          className="flex h-10 w-full items-center justify-between rounded-lg px-3 text-sm text-white/90 hover:bg-white/10"
                        >
                          <span>{min} minutes</span>
                        </button>
                      ))}
                      {playback.sleepTimerEndsAt && (
                        <button
                          type="button"
                          onClick={() => {
                            setSleepTimer(null);
                            setSleepMenuOpen(false);
                          }}
                          className="mt-1 flex h-10 w-full items-center rounded-lg border-t border-white/10 px-3 text-sm text-rose-400 hover:bg-white/5"
                        >
                          Cancel timer
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={toggleTheaterMode}
                className="hidden h-11 w-11 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 hover:text-white md:flex focus-ring"
                aria-label="Toggle theater mode"
              >
                {playback.theaterMode ? (
                  <Minimize2 className="h-5 w-5" />
                ) : (
                  <Maximize2 className="h-5 w-5" />
                )}
              </button>

              <button
                type="button"
                onClick={stopPlayback}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white focus-ring"
                aria-label="Close player"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Stage */}
          <div
            className={`relative z-10 flex flex-1 items-center justify-center overflow-hidden ${
              playback.theaterMode ? "p-0" : "p-4 md:p-8"
            }`}
          >
            <div
              className={`relative w-full overflow-hidden bg-black shadow-2xl ${
                playback.theaterMode
                  ? "h-full"
                  : "max-w-5xl aspect-video rounded-2xl border border-white/10"
              }`}
            >
              {isYouTube ? (
                <iframe
                  ref={youtubeIframeRef}
                  src={youtubeSrc}
                  title={media.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : media.mediaType === "audio" ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-6 bg-gradient-to-b from-[#161922] to-[#0a0b0e] p-6">
                  <SafeImage
                    src={media.coverUrl}
                    alt={media.title}
                    fallbackTitle={media.title}
                    className="h-44 w-44 rounded-2xl object-cover shadow-2xl md:h-60 md:w-60"
                  />
                  <div className="text-center">
                    <h2 className="font-display text-2xl font-semibold">
                      {media.title}
                    </h2>
                    <p className="mt-1 text-sm text-white/60">
                      {media.subtitle || "Local Audio"}
                    </p>
                  </div>
                  <audio
                    ref={videoRef as React.RefObject<HTMLAudioElement>}
                    src={media.url}
                    autoPlay
                    onTimeUpdate={(e) => {
                      const el = e.currentTarget;
                      updatePlaybackClock(
                        el.currentTime,
                        el.duration || 0,
                        !el.paused,
                      );
                    }}
                    onPlay={() =>
                      updatePlaybackClock(
                        playback.currentTime,
                        playback.duration,
                        true,
                      )
                    }
                    onPause={() =>
                      updatePlaybackClock(
                        playback.currentTime,
                        playback.duration,
                        false,
                      )
                    }
                    className="hidden"
                  />
                </div>
              ) : media.url ? (
                <video
                  ref={videoRef}
                  src={media.url}
                  poster={media.coverUrl}
                  autoPlay
                  playsInline
                  onTimeUpdate={(e) => {
                    const el = e.currentTarget;
                    updatePlaybackClock(
                      el.currentTime,
                      el.duration || 0,
                      !el.paused,
                    );
                  }}
                  onPlay={() =>
                    updatePlaybackClock(
                      playback.currentTime,
                      playback.duration,
                      true,
                    )
                  }
                  onPause={() =>
                    updatePlaybackClock(
                      playback.currentTime,
                      playback.duration,
                      false,
                    )
                  }
                  className="h-full w-full object-contain bg-black"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[#101319] p-6 text-center">
                  <SafeImage
                    src={media.coverUrl}
                    alt={media.title}
                    fallbackTitle={media.title}
                    className="h-48 w-80 rounded-xl object-cover opacity-80"
                  />
                  <p className="max-w-md text-sm text-white/75">
                    Direct video stream unavailable in this preview snapshot.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Controls */}
          <div className="relative z-10 border-t border-white/10 bg-[#0a0b0e]/95 px-4 py-4 md:px-8">
            <div className="mx-auto flex max-w-5xl flex-col gap-3">
              {/* Scrubber for direct streams */}
              {!isYouTube && (
                <div className="flex items-center gap-3">
                  <span className="w-12 text-right font-mono text-xs text-white/70 tabular-nums">
                    {formatDuration(playback.currentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={
                      playback.duration > 0
                        ? Math.floor(playback.duration)
                        : 100
                    }
                    value={Math.floor(playback.currentTime)}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    className="pihub-slider flex-1"
                    aria-label="Seek timeline"
                  />
                  <span className="w-12 font-mono text-xs text-white/70 tabular-nums">
                    {formatDuration(playback.duration)}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4">
                {/* Transport */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => seekRelative(-10)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 hover:text-white focus-ring"
                    aria-label="Back 10 seconds"
                  >
                    <RotateCcw className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-white transition-transform hover:scale-105 active:scale-95 focus-ring"
                    aria-label={playback.isPlaying ? "Pause" : "Play"}
                  >
                    {playback.isPlaying ? (
                      <Pause className="h-5 w-5 fill-current" />
                    ) : (
                      <Play className="h-5 w-5 fill-current translate-x-[1px]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => seekRelative(10)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 hover:text-white focus-ring"
                    aria-label="Forward 10 seconds"
                  >
                    <RotateCw className="h-5 w-5" />
                  </button>

                  {sponsorSkipOn && (
                    <button
                      type="button"
                      onClick={() => seekRelative(85)}
                      className="ml-1 flex h-11 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-medium text-white/90 hover:bg-white/10 whitespace-nowrap shrink-0 focus-ring"
                    >
                      <FastForward className="h-4 w-4" />
                      <span>Skip Intro</span>
                    </button>
                  )}

                  {subtitleOffsetOn && (
                    <div className="ml-1 hidden items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 h-11 sm:flex">
                      <Subtitles className="h-4 w-4 text-white/60 mr-1" />
                      <button
                        type="button"
                        onClick={() => adjustSubtitleOffset(-0.5)}
                        className="h-7 w-7 rounded text-xs text-white/80 hover:bg-white/10"
                      >
                        −
                      </button>
                      <span className="w-10 text-center font-mono text-xs tabular-nums">
                        {playback.subtitleOffsetSec > 0 ? "+" : ""}
                        {playback.subtitleOffsetSec.toFixed(1)}s
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustSubtitleOffset(0.5)}
                        className="h-7 w-7 rounded text-xs text-white/80 hover:bg-white/10"
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>

                {/* Volume */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 hover:text-white focus-ring"
                    aria-label={playback.muted ? "Unmute" : "Mute"}
                  >
                    {playback.muted || playback.volume === 0 ? (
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
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="pihub-slider w-24 md:w-32"
                    aria-label="Volume"
                  />
                  <span className="w-9 text-right font-mono text-xs text-white/70 tabular-nums">
                    {playback.muted ? 0 : playback.volume}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Docked Mini Player Bar */}
      {!playerExpanded && (
        <div className="fixed bottom-14 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 backdrop-blur-md md:bottom-0 md:left-52 md:px-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPlayerExpanded(true)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left focus-ring rounded-lg"
            >
              <SafeImage
                src={media.coverUrl}
                alt={media.title}
                className="h-11 w-16 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--fg)]">
                  {media.title}
                </p>
                <p className="truncate text-xs text-[var(--fg-muted)]">
                  {media.channel || media.source}
                  {sleepRemainingMin !== null
                    ? ` · Sleep ${sleepRemainingMin}m`
                    : ""}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={togglePlayPause}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent)] text-white hover:opacity-90 focus-ring"
                aria-label={playback.isPlaying ? "Pause" : "Play"}
              >
                {playback.isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current translate-x-[1px]" />
                )}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="hidden h-11 w-11 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)] sm:flex focus-ring"
                aria-label={playback.muted ? "Unmute" : "Mute"}
              >
                {playback.muted ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={stopPlayback}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)] focus-ring"
                aria-label="Stop playback"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
