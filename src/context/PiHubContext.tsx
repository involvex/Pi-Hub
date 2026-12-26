import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  AppRoute,
  BrowserBookmark,
  MediaItem,
  PiHubSettings,
  PiHubState,
  PlaybackState,
  PluginManifest,
  RemoteCommand,
  ShareConfig,
  TorrentItem,
  YouTubeBookmark,
} from "../types/pihub";
import { extractYouTubeIdClient } from "../utils/format";

export interface NetworkInfo {
  hostname: string;
  lanIps: string[];
  primaryIp: string;
  origin: string;
  httpsOrigin: string;
  port: number;
  httpsPort: number;
  platform: string;
  mediaRootLabel: string;
  sshFingerprint: string;
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: "default" | "success" | "error";
}

interface PiHubContextValue {
  loaded: boolean;
  state: PiHubState | null;
  network: NetworkInfo | null;
  adBlockDefaultsCount: number;
  activeRoute: AppRoute;
  setActiveRoute: (route: AppRoute) => void;
  sessionCode: string;
  wsConnected: boolean;
  isStandaloneRemote: boolean;
  playback: PlaybackState;
  playerExpanded: boolean;
  setPlayerExpanded: (v: boolean) => void;
  playMedia: (item: MediaItem, startExpanded?: boolean) => void;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => void;
  seekRelative: (delta: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  stopPlayback: () => void;
  setSleepTimer: (minutes: number | null) => void;
  adjustSubtitleOffset: (delta: number) => void;
  toggleTheaterMode: () => void;
  updatePlaybackClock: (
    currentTime: number,
    duration: number,
    isPlaying?: boolean,
  ) => void;
  sendRemoteCommand: (cmd: RemoteCommand) => void;
  updateSettings: (patch: Partial<PiHubSettings>) => Promise<void>;
  updateShares: (patch: Partial<ShareConfig>) => Promise<void>;
  removeHistoryItem: (id: string) => Promise<void>;
  addToYouTubeQueue: (
    urlOrId: string,
    title?: string,
    channel?: string,
  ) => Promise<YouTubeBookmark | null>;
  removeFromYouTubeQueue: (id: string) => Promise<void>;
  addBookmark: (data: {
    title: string;
    url: string;
    category: BrowserBookmark["category"];
  }) => Promise<boolean>;
  removeBookmark: (id: string) => Promise<void>;
  refreshTorrents: () => Promise<void>;
  addTorrent: (payload: {
    source: string;
    name?: string;
    targetFolder: string;
    sizeMb?: number;
  }) => Promise<boolean>;
  updateTorrentStatus: (
    id: string,
    status: TorrentItem["status"],
  ) => Promise<void>;
  deleteTorrent: (id: string) => Promise<void>;
  installPlugin: (manifest: Partial<PluginManifest>) => Promise<boolean>;
  updatePlugin: (
    id: string,
    patch: {
      enabled?: boolean;
      config?: Record<string, string | number | boolean>;
    },
  ) => Promise<void>;
  deletePlugin: (id: string) => Promise<void>;
  incrementAdBlock: (count: number) => Promise<void>;
  refreshState: () => Promise<void>;
  isPluginEnabled: (id: string) => boolean;
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem["tone"]) => void;
  dismissToast: (id: string) => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  youtubeIframeRef: React.RefObject<HTMLIFrameElement | null>;
}

const PiHubContext = createContext<PiHubContextValue | null>(null);

function getInitialSession(): string {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get("session");
  if (fromUrl)
    return fromUrl.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "living-room";
  return "living-room";
}

function getIsStandaloneRemote(): boolean {
  return window.location.pathname.startsWith("/remote");
}

export function PiHubProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<PiHubState | null>(null);
  const [network, setNetwork] = useState<NetworkInfo | null>(null);
  const [adBlockDefaultsCount, setAdBlockDefaultsCount] = useState(18);
  const [activeRoute, setActiveRouteState] = useState<AppRoute>(() =>
    getIsStandaloneRemote() ? "remote" : "home",
  );
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [sessionCode] = useState<string>(getInitialSession);
  const [isStandaloneRemote] = useState<boolean>(getIsStandaloneRemote);

  const [playback, setPlayback] = useState<PlaybackState>({
    activeMedia: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 80,
    muted: false,
    theaterMode: false,
    sleepTimerEndsAt: null,
    subtitleOffsetSec: 0,
    activeRoute: "home",
    connectedRemotes: 0,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const youtubeIframeRef = useRef<HTMLIFrameElement | null>(null);
  const stateLoadedOnceRef = useRef(false);
  const enteredFullscreenRef = useRef(false);
  const playbackRef = useRef(playback);
  playbackRef.current = playback;

  const notify = useCallback(
    (message: string, tone: ToastItem["tone"] = "default") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3400);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Apply theme attributes cleanly to <html>
  const applyTheme = useCallback((settings: PiHubSettings) => {
    const root = document.documentElement;
    const isLight = settings.themePreset === "daylight" || !settings.darkMode;
    if (isLight) {
      root.classList.remove("dark");
      root.setAttribute("data-theme", "daylight");
    } else {
      root.classList.add("dark");
      root.setAttribute("data-theme", settings.themePreset);
    }
    root.setAttribute("data-density", settings.density);
    if (
      settings.customAccent &&
      /^#[0-9a-fA-F]{6}$/.test(settings.customAccent)
    ) {
      root.style.setProperty("--accent", settings.customAccent);
      root.style.setProperty("--accent-hover", settings.customAccent);
      root.style.setProperty("--accent-soft", `${settings.customAccent}28`);
    } else {
      root.style.removeProperty("--accent");
      root.style.removeProperty("--accent-hover");
      root.style.removeProperty("--accent-soft");
    }
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch("/api/state");
      if (!res.ok) throw new Error("State fetch failed");
      const data = (await res.json()) as {
        state: PiHubState;
        network: NetworkInfo;
        adBlockDefaultsCount: number;
      };
      setState(data.state);
      setNetwork(data.network);
      setAdBlockDefaultsCount(data.adBlockDefaultsCount ?? 18);
      applyTheme(data.state.settings);

      if (!stateLoadedOnceRef.current) {
        stateLoadedOnceRef.current = true;
        if (!isStandaloneRemote) {
          setActiveRouteState(data.state.settings.startupRoute || "home");
          if (
            data.state.settings.resumeLastMedia &&
            data.state.continueWatching[0]
          ) {
            const first = data.state.continueWatching[0];
            setPlayback((p) => ({
              ...p,
              activeMedia: first,
              currentTime: first.progress ?? 0,
              duration: first.duration ?? 0,
              volume: data.state.settings.defaultVolume ?? 80,
            }));
          } else {
            setPlayback((p) => ({
              ...p,
              volume: data.state.settings.defaultVolume ?? 80,
            }));
          }
        }
      }
    } catch {
      notify("Could not connect to Pi-Hub server API.", "error");
    } finally {
      setLoaded(true);
    }
  }, [applyTheme, isStandaloneRemote, notify]);

  useEffect(() => {
    refreshState();
  }, [refreshState]);

  useEffect(() => {
    if (!state?.settings.autoFullscreen || isStandaloneRemote) {
      if (
        enteredFullscreenRef.current &&
        document.fullscreenElement &&
        !isStandaloneRemote
      ) {
        enteredFullscreenRef.current = false;
        void document.exitFullscreen?.().catch(() => {});
      }
      return;
    }

    const enterFullscreen = () => {
      if (document.fullscreenElement) return;
      void document.documentElement
        .requestFullscreen?.()
        .then(() => {
          enteredFullscreenRef.current = true;
        })
        .catch(() => {});
    };

    enterFullscreen();
    window.addEventListener("pointerdown", enterFullscreen, { once: true });
    window.addEventListener("keydown", enterFullscreen, { once: true });
    return () => {
      window.removeEventListener("pointerdown", enterFullscreen);
      window.removeEventListener("keydown", enterFullscreen);
    };
  }, [isStandaloneRemote, state?.settings.autoFullscreen]);

  // Helper to send commands to YouTube iframe
  const postToYouTube = useCallback((func: string, args: unknown[] = []) => {
    const win = youtubeIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      JSON.stringify({ event: "command", func, args }),
      "https://www.youtube-nocookie.com",
    );
  }, []);

  const pushWsState = useCallback(
    (nextState: Partial<PlaybackState>) => {
      if (isStandaloneRemote) return;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "state:update", state: nextState }));
      }
    },
    [isStandaloneRemote],
  );

  const setActiveRoute = useCallback(
    (route: AppRoute) => {
      setActiveRouteState(route);
      setPlayback((prev) => {
        const next = { ...prev, activeRoute: route };
        pushWsState({ activeRoute: route });
        return next;
      });
    },
    [pushWsState],
  );

  const persistHistory = useCallback(async (item: MediaItem) => {
    try {
      const res = await fetch("/api/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
      });
      if (res.ok) {
        const data = (await res.json()) as { continueWatching: MediaItem[] };
        setState((prev) =>
          prev ? { ...prev, continueWatching: data.continueWatching } : prev,
        );
      }
    } catch {
      // silent
    }
  }, []);

  const playMedia = useCallback(
    (item: MediaItem, startExpanded = true) => {
      const next: Partial<PlaybackState> = {
        activeMedia: item,
        isPlaying: true,
        currentTime: item.progress ?? 0,
        duration: item.duration ?? 0,
      };
      setPlayback((prev) => ({ ...prev, ...next }));
      if (startExpanded) setPlayerExpanded(true);
      pushWsState(next);
      persistHistory(item);
    },
    [persistHistory, pushWsState],
  );

  const togglePlayPause = useCallback(() => {
    setPlayback((prev) => {
      if (!prev.activeMedia) return prev;
      const nextPlaying = !prev.isPlaying;
      if (prev.activeMedia.source === "youtube") {
        postToYouTube(nextPlaying ? "playVideo" : "pauseVideo");
      } else if (videoRef.current) {
        if (nextPlaying) {
          videoRef.current.play().catch(() => {});
        } else {
          videoRef.current.pause();
        }
      }
      pushWsState({ isPlaying: nextPlaying });
      return { ...prev, isPlaying: nextPlaying };
    });
  }, [postToYouTube, pushWsState]);

  const seekTo = useCallback(
    (seconds: number) => {
      setPlayback((prev) => {
        const clamped = Math.max(
          0,
          prev.duration > 0 ? Math.min(seconds, prev.duration) : seconds,
        );
        if (prev.activeMedia?.source === "youtube") {
          postToYouTube("seekTo", [clamped, true]);
        } else if (videoRef.current) {
          videoRef.current.currentTime = clamped;
        }
        pushWsState({ currentTime: clamped });
        return { ...prev, currentTime: clamped };
      });
    },
    [postToYouTube, pushWsState],
  );

  const seekRelative = useCallback(
    (delta: number) => {
      seekTo(playbackRef.current.currentTime + delta);
    },
    [seekTo],
  );

  const setVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(vol)));
      if (videoRef.current) {
        videoRef.current.volume = clamped / 100;
        videoRef.current.muted = clamped === 0;
      }
      postToYouTube("setVolume", [clamped]);
      setPlayback((prev) => ({
        ...prev,
        volume: clamped,
        muted: clamped === 0,
      }));
      pushWsState({ volume: clamped, muted: clamped === 0 });
    },
    [postToYouTube, pushWsState],
  );

  const toggleMute = useCallback(() => {
    setPlayback((prev) => {
      const nextMuted = !prev.muted;
      if (videoRef.current) videoRef.current.muted = nextMuted;
      postToYouTube(nextMuted ? "mute" : "unMute");
      pushWsState({ muted: nextMuted });
      return { ...prev, muted: nextMuted };
    });
  }, [postToYouTube, pushWsState]);

  const stopPlayback = useCallback(() => {
    if (videoRef.current) videoRef.current.pause();
    postToYouTube("stopVideo");
    setPlayerExpanded(false);
    setPlayback((prev) => ({
      ...prev,
      isPlaying: false,
      activeMedia: null,
      currentTime: 0,
    }));
    pushWsState({ isPlaying: false, activeMedia: null, currentTime: 0 });
  }, [postToYouTube, pushWsState]);

  const setSleepTimer = useCallback(
    (minutes: number | null) => {
      const endsAt =
        minutes && minutes > 0 ? Date.now() + minutes * 60_000 : null;
      setPlayback((prev) => ({ ...prev, sleepTimerEndsAt: endsAt }));
      pushWsState({ sleepTimerEndsAt: endsAt });
      notify(
        endsAt ? `Sleep timer set for ${minutes} min.` : "Sleep timer cleared.",
      );
    },
    [notify, pushWsState],
  );

  const adjustSubtitleOffset = useCallback((delta: number) => {
    setPlayback((prev) => {
      const next = Math.round((prev.subtitleOffsetSec + delta) * 10) / 10;
      return { ...prev, subtitleOffsetSec: next };
    });
  }, []);

  const toggleTheaterMode = useCallback(() => {
    setPlayback((prev) => {
      const next = !prev.theaterMode;
      pushWsState({ theaterMode: next });
      return { ...prev, theaterMode: next };
    });
  }, [pushWsState]);

  const updatePlaybackClock = useCallback(
    (currentTime: number, duration: number, isPlaying?: boolean) => {
      setPlayback((prev) => ({
        ...prev,
        currentTime,
        duration: duration > 0 ? duration : prev.duration,
        isPlaying: typeof isPlaying === "boolean" ? isPlaying : prev.isPlaying,
      }));
    },
    [],
  );

  // Check active sleep timer
  useEffect(() => {
    if (!playback.sleepTimerEndsAt) return;
    const interval = window.setInterval(() => {
      if (
        playbackRef.current.sleepTimerEndsAt &&
        Date.now() >= playbackRef.current.sleepTimerEndsAt
      ) {
        setPlayback((prev) => ({
          ...prev,
          isPlaying: false,
          sleepTimerEndsAt: null,
        }));
        if (videoRef.current) videoRef.current.pause();
        postToYouTube("pauseVideo");
        notify("Sleep timer paused playback.");
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [notify, playback.sleepTimerEndsAt, postToYouTube]);

  // Real-time WebSocket connection for Mobile Remote Control
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | undefined;
    const role = isStandaloneRemote ? "remote" : "tv";

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws/remote?session=${encodeURIComponent(sessionCode)}&role=${role}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        if (role === "tv" && playbackRef.current.activeMedia) {
          ws.send(
            JSON.stringify({
              type: "state:update",
              state: playbackRef.current,
            }),
          );
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            state?: PlaybackState;
            connectedRemotes?: number;
            command?: RemoteCommand;
          };
          if (
            msg.type === "presence" &&
            typeof msg.connectedRemotes === "number"
          ) {
            setPlayback((prev) => ({
              ...prev,
              connectedRemotes: msg.connectedRemotes!,
            }));
          } else if (
            msg.type === "state:sync" &&
            msg.state &&
            isStandaloneRemote
          ) {
            setPlayback(msg.state);
          } else if (
            msg.type === "command" &&
            msg.command &&
            !isStandaloneRemote
          ) {
            const cmd = msg.command;
            switch (cmd.type) {
              case "toggle-play":
                togglePlayPause();
                break;
              case "play":
                if (!playbackRef.current.isPlaying) togglePlayPause();
                break;
              case "pause":
                if (playbackRef.current.isPlaying) togglePlayPause();
                break;
              case "seek":
                if (typeof cmd.value === "number") seekTo(cmd.value);
                break;
              case "seek-relative":
                if (typeof cmd.value === "number") seekRelative(cmd.value);
                break;
              case "set-volume":
                if (typeof cmd.value === "number") setVolume(cmd.value);
                break;
              case "toggle-mute":
                toggleMute();
                break;
              case "toggle-theater":
                toggleTheaterMode();
                break;
              case "set-sleep-timer":
                setSleepTimer(typeof cmd.value === "number" ? cmd.value : null);
                break;
              case "stop":
                stopPlayback();
                break;
              case "navigate":
                if (typeof cmd.value === "string") {
                  setPlayerExpanded(false);
                  setActiveRouteState(cmd.value as AppRoute);
                  pushWsState({ activeRoute: cmd.value as AppRoute });
                }
                break;
              case "load-youtube": {
                const raw = String(cmd.value || "");
                const id = extractYouTubeIdClient(raw);
                if (id) {
                  playMedia({
                    id: `yt-cast-${id}`,
                    title: `Cast from Remote`,
                    subtitle: "YouTube Embed",
                    source: "youtube",
                    mediaType: "video",
                    youtubeId: id,
                    url: `https://www.youtube-nocookie.com/embed/${id}`,
                    coverUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
                    duration: 0,
                  });
                  notify("Launched YouTube video from mobile remote.");
                }
                break;
              }
              case "dpad": {
                const dir = String(cmd.value || "");
                if (dir === "home") {
                  setPlayerExpanded(false);
                  setActiveRouteState("home");
                } else if (dir === "back") {
                  setPlayerExpanded(false);
                } else if (dir === "ok") {
                  if (playbackRef.current.activeMedia) togglePlayPause();
                } else if (dir === "left") {
                  seekRelative(-10);
                } else if (dir === "right") {
                  seekRelative(10);
                } else if (dir === "up") {
                  setVolume(playbackRef.current.volume + 5);
                } else if (dir === "down") {
                  setVolume(playbackRef.current.volume - 5);
                }
                break;
              }
              default:
                break;
            }
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [
    isStandaloneRemote,
    notify,
    playMedia,
    pushWsState,
    seekRelative,
    seekTo,
    sessionCode,
    setSleepTimer,
    setVolume,
    stopPlayback,
    toggleMute,
    togglePlayPause,
    toggleTheaterMode,
  ]);

  const sendRemoteCommand = useCallback(
    (cmd: RemoteCommand) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "command", command: cmd }));
      } else {
        notify("Remote connection is reconnecting…", "error");
      }
    },
    [notify],
  );

  const updateSettings = useCallback(
    async (patch: Partial<PiHubSettings>) => {
      setState((prev) => {
        if (!prev) return prev;
        const merged = { ...prev.settings, ...patch };
        applyTheme(merged);
        return { ...prev, settings: merged };
      });
      if (patch.autoFullscreen === true && !isStandaloneRemote) {
        void document.documentElement
          .requestFullscreen?.()
          .then(() => {
            enteredFullscreenRef.current = true;
          })
          .catch(() => {});
      }
      try {
        const res = await fetch("/api/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json()) as { settings: PiHubSettings };
        setState((prev) =>
          prev ? { ...prev, settings: data.settings } : prev,
        );
        applyTheme(data.settings);
      } catch {
        notify("Failed to save settings.", "error");
      }
    },
    [applyTheme, isStandaloneRemote, notify],
  );

  const updateShares = useCallback(
    async (patch: Partial<ShareConfig>) => {
      try {
        const res = await fetch("/api/shares", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json()) as { shareConfig: ShareConfig };
        setState((prev) =>
          prev ? { ...prev, shareConfig: data.shareConfig } : prev,
        );
      } catch {
        notify("Could not update share settings.", "error");
      }
    },
    [notify],
  );

  const removeHistoryItem = useCallback(async (id: string) => {
    const res = await fetch(`/api/history/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = (await res.json()) as { continueWatching: MediaItem[] };
      setState((prev) =>
        prev ? { ...prev, continueWatching: data.continueWatching } : prev,
      );
    }
  }, []);

  const addToYouTubeQueue = useCallback(
    async (urlOrId: string, title?: string, channel?: string) => {
      const res = await fetch("/api/youtube/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urlOrId, title, channel }),
      });
      const data = (await res.json()) as {
        item?: YouTubeBookmark;
        youtubeQueue?: YouTubeBookmark[];
        error?: string;
      };
      if (!res.ok || !data.item) {
        notify(data.error || "Invalid YouTube link.", "error");
        return null;
      }
      setState((prev) =>
        prev && data.youtubeQueue
          ? { ...prev, youtubeQueue: data.youtubeQueue }
          : prev,
      );
      notify("Added video to YouTube queue.", "success");
      return data.item;
    },
    [notify],
  );

  const removeFromYouTubeQueue = useCallback(async (id: string) => {
    const res = await fetch(`/api/youtube/queue/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = (await res.json()) as { youtubeQueue: YouTubeBookmark[] };
      setState((prev) =>
        prev ? { ...prev, youtubeQueue: data.youtubeQueue } : prev,
      );
    }
  }, []);

  const addBookmark = useCallback(
    async (payload: {
      title: string;
      url: string;
      category: BrowserBookmark["category"];
    }) => {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        bookmarks?: BrowserBookmark[];
        error?: string;
      };
      if (!res.ok || !data.bookmarks) {
        notify(data.error || "Could not save bookmark.", "error");
        return false;
      }
      setState((prev) =>
        prev ? { ...prev, bookmarks: data.bookmarks! } : prev,
      );
      notify("Bookmark saved.", "success");
      return true;
    },
    [notify],
  );

  const removeBookmark = useCallback(async (id: string) => {
    const res = await fetch(`/api/bookmarks/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = (await res.json()) as { bookmarks: BrowserBookmark[] };
      setState((prev) =>
        prev ? { ...prev, bookmarks: data.bookmarks } : prev,
      );
    }
  }, []);

  const refreshTorrents = useCallback(async () => {
    const res = await fetch("/api/torrents");
    if (res.ok) {
      const data = (await res.json()) as { torrents: TorrentItem[] };
      setState((prev) => (prev ? { ...prev, torrents: data.torrents } : prev));
    }
  }, []);

  const addTorrent = useCallback(
    async (payload: {
      source: string;
      name?: string;
      targetFolder: string;
      sizeMb?: number;
    }) => {
      const res = await fetch("/api/torrents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        torrents?: TorrentItem[];
        error?: string;
      };
      if (!res.ok || !data.torrents) {
        notify(data.error || "Invalid torrent link.", "error");
        return false;
      }
      setState((prev) => (prev ? { ...prev, torrents: data.torrents! } : prev));
      notify("Torrent added to queue.", "success");
      return true;
    },
    [notify],
  );

  const updateTorrentStatus = useCallback(
    async (id: string, status: TorrentItem["status"]) => {
      const res = await fetch(`/api/torrents/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const data = (await res.json()) as { torrents: TorrentItem[] };
        setState((prev) =>
          prev ? { ...prev, torrents: data.torrents } : prev,
        );
      }
    },
    [],
  );

  const deleteTorrent = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/torrents/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        const data = (await res.json()) as { torrents: TorrentItem[] };
        setState((prev) =>
          prev ? { ...prev, torrents: data.torrents } : prev,
        );
        notify("Torrent removed from queue.");
      }
    },
    [notify],
  );

  const installPlugin = useCallback(
    async (manifest: Partial<PluginManifest>) => {
      const res = await fetch("/api/plugins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(manifest),
      });
      const data = (await res.json()) as {
        plugins?: PluginManifest[];
        error?: string;
      };
      if (!res.ok || !data.plugins) {
        notify(data.error || "Invalid plugin manifest.", "error");
        return false;
      }
      setState((prev) => (prev ? { ...prev, plugins: data.plugins! } : prev));
      notify("Plugin installed.", "success");
      return true;
    },
    [notify],
  );

  const updatePlugin = useCallback(
    async (
      id: string,
      patch: {
        enabled?: boolean;
        config?: Record<string, string | number | boolean>;
      },
    ) => {
      const res = await fetch(`/api/plugins/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const data = (await res.json()) as { plugins: PluginManifest[] };
        setState((prev) => (prev ? { ...prev, plugins: data.plugins } : prev));
      }
    },
    [],
  );

  const deletePlugin = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/plugins/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        plugins?: PluginManifest[];
        error?: string;
      };
      if (!res.ok || !data.plugins) {
        notify(data.error || "Could not remove plugin.", "error");
        return;
      }
      setState((prev) => (prev ? { ...prev, plugins: data.plugins! } : prev));
      notify("Plugin uninstalled.");
    },
    [notify],
  );

  const incrementAdBlock = useCallback(async (count: number) => {
    const res = await fetch("/api/adblock/increment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ count }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        adBlockStats: PiHubState["adBlockStats"];
      };
      setState((prev) =>
        prev ? { ...prev, adBlockStats: data.adBlockStats } : prev,
      );
    }
  }, []);

  const isPluginEnabled = useCallback(
    (id: string) =>
      Boolean(state?.plugins.some((p) => p.id === id && p.enabled)),
    [state],
  );

  return (
    <PiHubContext.Provider
      value={{
        loaded,
        state,
        network,
        adBlockDefaultsCount,
        activeRoute,
        setActiveRoute,
        sessionCode,
        wsConnected,
        isStandaloneRemote,
        playback,
        playerExpanded,
        setPlayerExpanded,
        playMedia,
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
        sendRemoteCommand,
        updateSettings,
        updateShares,
        removeHistoryItem,
        addToYouTubeQueue,
        removeFromYouTubeQueue,
        addBookmark,
        removeBookmark,
        refreshTorrents,
        addTorrent,
        updateTorrentStatus,
        deleteTorrent,
        installPlugin,
        updatePlugin,
        deletePlugin,
        incrementAdBlock,
        refreshState,
        isPluginEnabled,
        toasts,
        notify,
        dismissToast,
        videoRef,
        youtubeIframeRef,
      }}
    >
      {children}
    </PiHubContext.Provider>
  );
}

export function usePiHub() {
  const ctx = useContext(PiHubContext);
  if (!ctx) throw new Error("usePiHub must be used inside PiHubProvider");
  return ctx;
}
