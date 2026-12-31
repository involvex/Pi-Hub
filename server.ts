import "dotenv/config";
import express, { type Request, type Response } from "express";
import http from "http";
import https from "https";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import os from "os";
import net from "net";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import multer from "multer";
import QRCode from "qrcode";
import { ensureHttpsCerts, listLanIPv4 } from "./httpsCerts.ts";
import type {
  ArdItem,
  FileEntry,
  FolderSummary,
  HardwareSample,
  HardwareSnapshot,
  MediaItem,
  PiHubState,
  PlaybackState,
  PluginManifest,
  RemoteCommand,
  TorrentItem,
} from "./src/types/pihub.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
const DATA_DIR = path.resolve(__dirname, "data");
const STATE_FILE = path.join(DATA_DIR, "pihub-state.json");
const CERT_DIR = path.join(DATA_DIR, "certs");
const MEDIA_ROOT = path.resolve(__dirname, "pi-media");

const HERO_IMG = "/src/assets/images/hero_cinema_backdrop_1798259229412.jpg";
const ALPINE_IMG = "/src/assets/images/poster_alpine_doc_1798259230354.jpg";
const TOKYO_IMG = "/src/assets/images/poster_tokyo_night_1798259229394.jpg";
const COASTAL_IMG =
  "/src/assets/images/poster_coastal_voyage_1798259230113.jpg";
const SYNTH_IMG = "/src/assets/images/poster_synth_studio_1798259231500.jpg";
const SPACE_IMG = "/src/assets/images/poster_deep_space_1798259230569.jpg";

const DEFAULT_AD_DOMAINS = [
  "doubleclick.net",
  "googlesyndication.com",
  "googleadservices.com",
  "google-analytics.com",
  "googletagmanager.com",
  "facebook.net",
  "connect.facebook.net",
  "amazon-adsystem.com",
  "taboola.com",
  "outbrain.com",
  "adnxs.com",
  "criteo.com",
  "rubiconproject.com",
  "pubmatic.com",
  "scorecardresearch.com",
  "quantserve.com",
  "hotjar.com",
  "popads.net",
];

const ARD_CHANNELS = new Set([
  "ARD",
  "Das Erste",
  "WDR",
  "NDR",
  "BR",
  "SWR",
  "MDR",
  "HR",
  "RBB",
  "SR",
  "ONE",
  "arte",
  "3sat",
  "PHOENIX",
  "ARD-alpha",
  "tagesschau24",
]);

function createDefaultState(): PiHubState {
  return {
    settings: {
      deviceName: "Living Room Pi-Hub",
      themePreset: "obsidian",
      customAccent: "#e11d48",
      darkMode: true,
      density: "tv",
      startupRoute: "home",
      autoFullscreen: false,
      resumeLastMedia: true,
      restoreBrowserTabs: true,
      startLanShareOnBoot: true,
      startSftpOnBoot: true,
      startTorrentOnBoot: true,
      adBlockerEnabled: true,
      customBlockedDomains: [],
      globalDownloadLimitKbps: 12000,
      globalUploadLimitKbps: 2000,
      defaultVolume: 80,
      autoSkipIntros: false,
      hardwareDecodeHint: true,
      showOfflineOnly: false,
    },
    shareConfig: {
      smbEnabled: true,
      smbName: "PiHubMedia",
      webdavEnabled: true,
      httpShareEnabled: true,
      sftpEnabled: true,
      sftpPort: 22,
      sftpUser: "pi",
      sftpRoot: "/srv/pi-hub/media",
      readOnly: false,
      sharedFolders: ["Movies", "Series", "Music", "ARD Offline", "Downloads"],
    },
    continueWatching: [
      {
        id: "cw-observatory",
        title: "Northern Horizons",
        subtitle: "Observatory Dispatch · 4K HDR",
        source: "youtube",
        mediaType: "video",
        youtubeId: "eRsGyueVLvQ",
        url: "https://www.youtube-nocookie.com/embed/eRsGyueVLvQ",
        coverUrl: HERO_IMG,
        duration: 1840,
        progress: 640,
        channel: "Pi Cinema",
        description:
          "A quiet visual journey above misty Nordic fjords captured from an alpine research station at blue hour.",
        lastPlayedAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
      },
      {
        id: "cw-alps",
        title: "Winter Ridge: Bavarian Alps",
        subtitle: "ARD Mediathek · Documentary",
        source: "youtube",
        mediaType: "video",
        youtubeId: "LXb3EKWsInQ",
        url: "https://www.youtube-nocookie.com/embed/LXb3EKWsInQ",
        coverUrl: ALPINE_IMG,
        duration: 2680,
        progress: 1120,
        channel: "BR / ARD",
        description:
          "High-altitude cinematography tracing storm fronts and twilight valleys across southern Bavaria.",
        lastPlayedAt: new Date(Date.now() - 1000 * 60 * 190).toISOString(),
      },
      {
        id: "cw-orbit",
        title: "Low Earth Orbit",
        subtitle: "Live Earth View · Ambient",
        source: "youtube",
        mediaType: "video",
        youtubeId: "R6MlUcmOul8",
        url: "https://www.youtube-nocookie.com/embed/R6MlUcmOul8",
        coverUrl: SPACE_IMG,
        duration: 3600,
        progress: 890,
        channel: "Orbital Feed",
        description:
          "Continuous high-definition horizon perspectives from low Earth orbit with calm ambient audio.",
        lastPlayedAt: new Date(Date.now() - 1000 * 60 * 60 * 9).toISOString(),
      },
    ],
    youtubeQueue: [
      {
        id: "yt-1",
        youtubeId: "aqz-KE-bpKQ",
        title: "Big Buck Bunny",
        channel: "Blender",
        duration: 634,
        coverUrl: SYNTH_IMG,
        addedAt: new Date().toISOString(),
      },
      {
        id: "yt-2",
        youtubeId: "LXb3EKWsInQ",
        title: "Costa Rica & Alpine 4K HDR Showcase",
        channel: "Jacob + Katie Schwarz",
        duration: 314,
        coverUrl: ALPINE_IMG,
        addedAt: new Date().toISOString(),
      },
      {
        id: "yt-3",
        youtubeId: "eRsGyueVLvQ",
        title: "Sintel",
        channel: "Blender",
        duration: 888,
        coverUrl: HERO_IMG,
        addedAt: new Date().toISOString(),
      },
      {
        id: "yt-4",
        youtubeId: "4xDzrJKXOOY",
        title: "Rainy Tokyo Night Walk — Binaural Audio",
        channel: "City Ambience",
        duration: 2420,
        coverUrl: TOKYO_IMG,
        addedAt: new Date().toISOString(),
      },
      {
        id: "yt-5",
        youtubeId: "R6MlUcmOul8",
        title: "Tears of Steel",
        channel: "Blender",
        duration: 734,
        coverUrl: SPACE_IMG,
        addedAt: new Date().toISOString(),
      },
    ],
    bookmarks: [
      {
        id: "bm-prime",
        title: "Amazon Prime Video",
        url: "https://www.amazon.de/gp/video/storefront",
        category: "Streaming",
        drmProtected: true,
        note: "Uses Widevine DRM. Open in external kiosk window for full HD playback.",
      },
      {
        id: "bm-ard",
        title: "ARD Mediathek",
        url: "https://www.ardmediathek.de",
        category: "Broadcast",
        drmProtected: false,
        note: "Use the native ARD tab for direct ad-free MP4 streaming.",
      },
      {
        id: "bm-netflix",
        title: "Netflix",
        url: "https://www.netflix.com",
        category: "Streaming",
        drmProtected: true,
        note: "Requires Chromium Widevine DRM in kiosk mode.",
      },
      {
        id: "bm-disney",
        title: "Disney+",
        url: "https://www.disneyplus.com",
        category: "Streaming",
        drmProtected: true,
        note: "Launch in kiosk window for protected streams.",
      },
      {
        id: "bm-arte",
        title: "ARTE TV",
        url: "https://www.arte.tv/de/",
        category: "Broadcast",
        drmProtected: false,
        note: "European culture & documentary library.",
      },
      {
        id: "bm-vimeo",
        title: "Vimeo Staff Picks",
        url: "https://vimeo.com/channels/staffpicks",
        category: "Video",
        drmProtected: false,
        note: "Curated independent short films.",
      },
    ],
    torrents: [
      {
        id: "tor-bbb",
        name: "Big Buck Bunny 1080p Blender Open Movie",
        source:
          "magnet:?xt=urn:btih:dd8255ecdc7ca55fb0bbf81323d87062db1f6d1c&dn=Big+Buck+Bunny",
        status: "completed",
        progress: 100,
        sizeBytes: 276 * 1024 * 1024,
        downloadedBytes: 276 * 1024 * 1024,
        downloadRateBps: 0,
        uploadRateBps: 185000,
        peers: 14,
        seeds: 62,
        ratio: 1.42,
        targetFolder: "Movies",
        addedAt: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(),
      },
      {
        id: "tor-sintel",
        name: "Sintel 4K Open Cinema Master (CC-BY)",
        source:
          "magnet:?xt=urn:btih:08ada5a7a6183aae1e09d831df6748d566095a10&dn=Sintel",
        status: "paused",
        progress: 64,
        sizeBytes: 940 * 1024 * 1024,
        downloadedBytes: 601 * 1024 * 1024,
        downloadRateBps: 0,
        uploadRateBps: 0,
        peers: 0,
        seeds: 28,
        ratio: 0.31,
        targetFolder: "Movies",
        addedAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
      },
      {
        id: "tor-raspberry-os",
        name: "Raspberry Pi OS Lite (64-bit) Archive",
        source:
          "magnet:?xt=urn:btih:9f412c71a48a948c6d80bb5d9b21e88e4e01c2a9&dn=Raspios-Lite-64",
        status: "seeding",
        progress: 100,
        sizeBytes: 448 * 1024 * 1024,
        downloadedBytes: 448 * 1024 * 1024,
        downloadRateBps: 0,
        uploadRateBps: 420000,
        peers: 7,
        seeds: 94,
        ratio: 2.18,
        targetFolder: "Downloads",
        addedAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
      },
    ],
    plugins: [
      {
        id: "plugin-sleep-timer",
        name: "Sleep Timer",
        description:
          "Adds a live countdown timer inside the player bar to pause playback automatically.",
        version: "1.2.0",
        author: "Pi-Hub Core",
        category: "Playback",
        enabled: true,
        builtIn: true,
        hookSlot: "player-tool",
        config: { defaultMinutes: 30 },
      },
      {
        id: "plugin-ambient-glow",
        name: "Ambient Edge Glow",
        description:
          "Projects a subtle cinema backlight halo behind the active video player stage.",
        version: "1.0.4",
        author: "Pi-Hub Core",
        category: "Interface",
        enabled: true,
        builtIn: true,
        hookSlot: "overlay",
        config: { intensity: 45 },
      },
      {
        id: "plugin-subtitle-offset",
        name: "Subtitle Sync Adjuster",
        description:
          "Fine-tune subtitle timing offset in 0.5-second increments from the player bar.",
        version: "1.1.0",
        author: "Pi-Hub Core",
        category: "Playback",
        enabled: false,
        builtIn: true,
        hookSlot: "player-tool",
        config: { stepSeconds: 0.5 },
      },
      {
        id: "plugin-sponsor-skip",
        name: "Chapter & Intro Skip",
        description:
          "Exposes quick +85s intro skip controls inside YouTube and documentary playback.",
        version: "0.9.5",
        author: "Community",
        category: "Playback",
        enabled: true,
        builtIn: true,
        hookSlot: "player-tool",
        config: { skipSeconds: 85 },
      },
      {
        id: "plugin-tagesschau-tile",
        name: "Tagesschau Quick Launch",
        description:
          "Pins a one-tap Tagesschau 24 news shortcut directly on the Home Hub.",
        version: "1.0.0",
        author: "Community",
        category: "Shortcuts",
        enabled: false,
        builtIn: true,
        hookSlot: "home-tile",
        shortcutUrl: "https://www.tagesschau.de",
        config: { label: "Tagesschau" },
      },
    ],
    adBlockStats: {
      blockedTotal: 1482,
      blockedLastSession: 47,
    },
  };
}

let state: PiHubState = createDefaultState();

async function ensureDirectories() {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  const subdirs = [
    "Movies",
    "Series",
    "Music",
    "ARD Offline",
    "Downloads",
    "Subtitles",
  ];
  for (const dir of subdirs) {
    await fsp.mkdir(path.join(MEDIA_ROOT, dir), { recursive: true });
  }
  const readmePath = path.join(MEDIA_ROOT, "README.txt");
  if (!fs.existsSync(readmePath)) {
    await fsp.writeFile(
      readmePath,
      [
        "Pi-Hub Media Vault",
        "==================",
        "Upload MP4, WebM, MKV, MP3, FLAC, or WAV files into these folders.",
        "All files placed here are browsable in Files, streamable with byte-range seeking,",
        "and shareable across your LAN once mounted via SMB, WebDAV, or SFTP on Raspberry Pi OS.",
      ].join("\n"),
      "utf8",
    );
  }
}

const STALE_YOUTUBE_IDS: Record<
  string,
  { youtubeId: string; title: string; channel: string; duration: number }
> = {
  jfKfPfyJRdk: {
    youtubeId: "aqz-KE-bpKQ",
    title: "Big Buck Bunny",
    channel: "Blender",
    duration: 634,
  },
  "ysz5S6PUM-U": {
    youtubeId: "eRsGyueVLvQ",
    title: "Sintel",
    channel: "Blender",
    duration: 888,
  },
  xRPjKQtRXR8: {
    youtubeId: "R6MlUcmOul8",
    title: "Tears of Steel",
    channel: "Blender",
    duration: 734,
  },
};

function replaceStaleYouTubeId(
  youtubeId: string | undefined,
): string | undefined {
  if (!youtubeId) return youtubeId;
  return STALE_YOUTUBE_IDS[youtubeId]?.youtubeId ?? youtubeId;
}

function migrateStaleYouTubeEntries(next: PiHubState): boolean {
  let changed = false;
  next.youtubeQueue = next.youtubeQueue.map((item) => {
    const replacement = STALE_YOUTUBE_IDS[item.youtubeId];
    if (!replacement) return item;
    changed = true;
    return {
      ...item,
      youtubeId: replacement.youtubeId,
      title: replacement.title,
      channel: replacement.channel,
      duration: replacement.duration,
      coverUrl: `https://i.ytimg.com/vi/${replacement.youtubeId}/hqdefault.jpg`,
    };
  });
  next.continueWatching = next.continueWatching.map((item) => {
    const currentId = item.youtubeId;
    const replacementId = replaceStaleYouTubeId(currentId);
    if (!currentId || !replacementId || replacementId === currentId)
      return item;
    const replacement = STALE_YOUTUBE_IDS[currentId];
    changed = true;
    return {
      ...item,
      youtubeId: replacementId,
      url: `https://www.youtube-nocookie.com/embed/${replacementId}`,
      title: replacement?.title ?? item.title,
      channel: replacement?.channel ?? item.channel,
      duration: replacement?.duration ?? item.duration,
      coverUrl: `https://i.ytimg.com/vi/${replacementId}/hqdefault.jpg`,
    };
  });
  return changed;
}

function migrateQueuedTorrents(next: PiHubState): boolean {
  let changed = false;
  next.torrents = next.torrents.map((item) => {
    if (item.status !== "downloading") return item;
    changed = true;
    return {
      ...item,
      status: "queued",
      downloadRateBps: 0,
      uploadRateBps: 0,
      peers: 0,
      seeds: 0,
    };
  });
  return changed;
}

async function loadState() {
  await ensureDirectories();
  try {
    const raw = await fsp.readFile(STATE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PiHubState>;
    const defaults = createDefaultState();
    state = {
      settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
      shareConfig: { ...defaults.shareConfig, ...(parsed.shareConfig ?? {}) },
      continueWatching: Array.isArray(parsed.continueWatching)
        ? parsed.continueWatching
        : defaults.continueWatching,
      youtubeQueue: Array.isArray(parsed.youtubeQueue)
        ? parsed.youtubeQueue
        : defaults.youtubeQueue,
      bookmarks: Array.isArray(parsed.bookmarks)
        ? parsed.bookmarks
        : defaults.bookmarks,
      torrents: Array.isArray(parsed.torrents)
        ? parsed.torrents
        : defaults.torrents,
      plugins: Array.isArray(parsed.plugins)
        ? parsed.plugins
        : defaults.plugins,
      adBlockStats: parsed.adBlockStats ?? defaults.adBlockStats,
    };
    const migratedYouTube = migrateStaleYouTubeEntries(state);
    const migratedTorrents = migrateQueuedTorrents(state);
    if (migratedYouTube || migratedTorrents) {
      await saveState();
    }
  } catch {
    state = createDefaultState();
    await saveState();
  }
}

async function saveState() {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${STATE_FILE}.tmp`;
  await fsp.writeFile(tmpFile, JSON.stringify(state, null, 2), "utf8");
  await fsp.rename(tmpFile, STATE_FILE);
}

function getSafeMediaPath(relativeInput: unknown): string | null {
  const rel =
    typeof relativeInput === "string" ? relativeInput.replace(/\\/g, "/") : "";
  const cleaned = rel.replace(/^\/+/, "");
  const resolved = path.resolve(MEDIA_ROOT, cleaned);
  if (resolved === MEDIA_ROOT || resolved.startsWith(MEDIA_ROOT + path.sep)) {
    return resolved;
  }
  return null;
}

function toMediaRelative(fullPath: string): string {
  return path.relative(MEDIA_ROOT, fullPath).replace(/\\/g, "/");
}

function sanitizeFilename(name: string): string {
  const base = path
    .basename(name)
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .trim();
  if (!base || base === "." || base === "..") return `file-${Date.now()}`;
  return base.slice(0, 180);
}

function classifyMediaType(filename: string): FileEntry["mediaType"] {
  const ext = path.extname(filename).toLowerCase();
  if ([".mp4", ".webm", ".mkv", ".mov", ".m4v", ".ogg"].includes(ext))
    return "video";
  if ([".mp3", ".flac", ".wav", ".m4a", ".aac", ".opus"].includes(ext))
    return "audio";
  if ([".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)) return "image";
  if ([".srt", ".vtt", ".ass"].includes(ext)) return "subtitle";
  return "other";
}

function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const map: Record<string, string> = {
    ".mp4": "video/mp4",
    ".m4v": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".mkv": "video/x-matroska",
    ".ogg": "video/ogg",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".wav": "audio/wav",
    ".flac": "audio/flac",
    ".aac": "audio/aac",
    ".opus": "audio/opus",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".vtt": "text/vtt; charset=utf-8",
    ".srt": "text/plain; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
  };
  return map[ext] || "application/octet-stream";
}

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim();
  if (!lower) return true;
  if (
    lower === "localhost" ||
    lower === "localhost.localdomain" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  const ipType = net.isIP(lower);
  if (ipType === 4) {
    const parts = lower.split(".").map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (ipType === 6) {
    if (lower === "::1" || lower === "::") return true;
    if (
      lower.startsWith("fe80:") ||
      lower.startsWith("fc") ||
      lower.startsWith("fd")
    )
      return true;
    if (lower.includes("127.0.0.1") || lower.includes("169.254.")) return true;
    return false;
  }
  return false;
}

function parseSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
      return null;
    if (isPrivateOrBlockedHostname(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getLocalNetworkInfo(req: Request) {
  const addresses = listLanIPv4();
  const forwardedProto = (req.headers["x-forwarded-proto"] as string) || "http";
  const host =
    (req.headers["x-forwarded-host"] as string) ||
    req.headers.host ||
    `localhost:${PORT}`;
  const origin = `${forwardedProto}://${host}`;
  const primaryIp = addresses[0] || "raspberrypi.local";
  return {
    hostname: os.hostname(),
    lanIps: addresses,
    primaryIp,
    origin,
    httpsOrigin: `https://${primaryIp}:${HTTPS_PORT}`,
    port: PORT,
    httpsPort: HTTPS_PORT,
    platform: `${os.platform()} ${os.arch()}`,
    mediaRootLabel: state.shareConfig.sftpRoot || "/srv/pi-hub/media",
    sshFingerprint: "SHA256:pIHub9xK4mN2vQ8rL7cT5dW1zB6yF3sA0jE8gH4uP2o",
  };
}

function isYouTubeHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "youtu.be" ||
    host === "youtube.com" ||
    host.endsWith(".youtube.com") ||
    host === "youtube-nocookie.com" ||
    host.endsWith(".youtube-nocookie.com")
  );
}

function htmlToPlainSummary(html: string): string {
  const plainText = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<script\b[^>]*>[\s\S]*$/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 600);

  if (
    /ytBootstrapConfig|ytcfg\.set|window\.ytplayer|CLIENT_CANARY_STATE/i.test(
      plainText,
    )
  ) {
    return "This page cannot be previewed inside Pi-Hub. Open it in a standalone window.";
  }
  return plainText;
}

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) {
      const id = url.pathname.replace("/", "").slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (
      url.hostname.includes("youtube.com") ||
      url.hostname.includes("youtube-nocookie.com")
    ) {
      const v = url.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex(
        (p) => p === "embed" || p === "shorts" || p === "live",
      );
      if (
        embedIdx >= 0 &&
        parts[embedIdx + 1] &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[embedIdx + 1])
      ) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

function isDomainBlocked(hostname: string, extraDomains: string[]): boolean {
  const lower = hostname.toLowerCase();
  const all = [
    ...DEFAULT_AD_DOMAINS,
    ...extraDomains.map((d) => d.toLowerCase().trim()).filter(Boolean),
  ];
  return all.some((d) => lower === d || lower.endsWith(`.${d}`));
}

const DRM_HOSTS = [
  "amazon.de",
  "amazon.com",
  "primevideo.com",
  "netflix.com",
  "disneyplus.com",
  "max.com",
  "sky.de",
];

const CURATED_ARD_FALLBACK: ArdItem[] = [
  {
    id: "ard-fb-1",
    title: "Sturm über der Nordsee — Die Leuchtturmwärter",
    topic: "NDR Doku",
    channel: "NDR",
    description:
      "Ein atmosphärischer Blick auf das Leben zwischen Wind, Gezeiten und den letzten Leuchtfeuern der deutschen Küste.",
    duration: 2670,
    timestamp: Math.floor(Date.now() / 1000) - 86400 * 2,
    urlVideo: "",
    urlWebsite: "https://www.ardmediathek.de/ndr",
    coverUrl: COASTAL_IMG,
  },
  {
    id: "ard-fb-2",
    title: "Bergwelten im Zwielicht — Winter in den Alpen",
    topic: "BR Heimat & Natur",
    channel: "BR",
    description:
      "Wenn der erste Schnee die Grate bedeckt: Unterwegs mit Bergwacht und Wetterstationen oberhalb von 2.500 Metern.",
    duration: 2640,
    timestamp: Math.floor(Date.now() / 1000) - 86400 * 4,
    urlVideo: "",
    urlWebsite: "https://www.ardmediathek.de/br",
    coverUrl: ALPINE_IMG,
  },
  {
    id: "ard-fb-3",
    title: "Analogklang — Wie Synthesizer die Filmwelt veränderten",
    topic: "Kultur & Musik",
    channel: "arte",
    description:
      "Von frühen Bandmaschinen bis zur modernen Filmmusik: Porträts von Klangtüftlern und Studios.",
    duration: 3120,
    timestamp: Math.floor(Date.now() / 1000) - 86400 * 7,
    urlVideo: "",
    urlWebsite: "https://www.ardmediathek.de",
    coverUrl: SYNTH_IMG,
  },
  {
    id: "ard-fb-4",
    title: "Blick ins All — Europas neue Missionen im Orbit",
    topic: "Wissenschaft",
    channel: "ARD",
    description:
      "Ein Bericht über aktuelle Erdbeobachtungssatelliten und die Datenströme aus dem niedrigen Erdorbit.",
    duration: 1890,
    timestamp: Math.floor(Date.now() / 1000) - 86400 * 10,
    urlVideo: "",
    urlWebsite: "https://www.ardmediathek.de",
    coverUrl: SPACE_IMG,
  },
];

async function scanLocalLibrary(): Promise<MediaItem[]> {
  const results: MediaItem[] = [];
  const walk = async (dir: string, depth: number) => {
    if (depth > 3) return;
    let entries: fs.Dirent[] = [];
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full, depth + 1);
      } else {
        const mediaType = classifyMediaType(entry.name);
        if (mediaType === "video" || mediaType === "audio") {
          const stat = await fsp.stat(full);
          const rel = toMediaRelative(full);
          const folder = path.dirname(rel);
          results.push({
            id: `local-${Buffer.from(rel).toString("base64url").slice(0, 20)}`,
            title: entry.name.replace(/\.[^.]+$/, "").replace(/[._-]+/g, " "),
            subtitle: `${folder === "." ? "Root" : folder} · ${mediaType === "video" ? "Local Video" : "Local Audio"}`,
            source: "local",
            mediaType,
            url: `/api/media/stream/${rel.split("/").map(encodeURIComponent).join("/")}`,
            coverUrl: mediaType === "audio" ? SYNTH_IMG : HERO_IMG,
            duration: 0,
            sizeBytes: stat.size,
            relativePath: rel,
            offlineCached: true,
          });
        }
      }
    }
  };
  await walk(MEDIA_ROOT, 0);
  return results;
}

const uploadStorage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const rawTarget = typeof req.query.dir === "string" ? req.query.dir : "";
    const safeDir = getSafeMediaPath(rawTarget);
    if (!safeDir) {
      cb(new Error("Invalid upload target directory"), MEDIA_ROOT);
      return;
    }
    fs.mkdirSync(safeDir, { recursive: true });
    cb(null, safeDir);
  },
  filename: (_req, file, cb) => {
    cb(null, sanitizeFilename(file.originalname));
  },
});

const upload = multer({
  storage: uploadStorage,
  limits: { fileSize: 250 * 1024 * 1024 },
});

interface WsClientMeta {
  ws: WebSocket;
  session: string;
  role: "tv" | "remote";
}

async function startServer() {
  await loadState();

  const app = express();
  app.set("trust proxy", 1);
  app.use((_req, res, next) => {
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.use(express.json({ limit: "2mb" }));

  const server = http.createServer(app);
  const remoteSockets = new WebSocketServer({ noServer: true });

  function attachRemoteUpgrade(target: http.Server | https.Server) {
    target.on("upgrade", (req, socket, head) => {
      const pathname = new URL(req.url || "/", "http://localhost").pathname;
      if (pathname !== "/ws/remote") return;
      remoteSockets.handleUpgrade(req, socket, head, (ws) => {
        remoteSockets.emit("connection", ws, req);
      });
    });
  }

  attachRemoteUpgrade(server);

  const clients = new Set<WsClientMeta>();
  const sessionStates = new Map<string, PlaybackState>();

  function getSessionState(session: string): PlaybackState {
    if (!sessionStates.has(session)) {
      sessionStates.set(session, {
        activeMedia: state.continueWatching[0] ?? null,
        isPlaying: false,
        currentTime: state.continueWatching[0]?.progress ?? 0,
        duration: state.continueWatching[0]?.duration ?? 0,
        volume: state.settings.defaultVolume,
        muted: false,
        theaterMode: false,
        sleepTimerEndsAt: null,
        subtitleOffsetSec: 0,
        activeRoute: state.settings.startupRoute,
        connectedRemotes: 0,
      });
    }
    return sessionStates.get(session)!;
  }

  function countRemotes(session: string): number {
    let count = 0;
    for (const client of clients) {
      if (
        client.session === session &&
        client.role === "remote" &&
        client.ws.readyState === WebSocket.OPEN
      ) {
        count += 1;
      }
    }
    return count;
  }

  function broadcastSession(session: string, payload: unknown) {
    const encoded = JSON.stringify(payload);
    for (const client of clients) {
      if (
        client.session === session &&
        client.ws.readyState === WebSocket.OPEN
      ) {
        client.ws.send(encoded);
      }
    }
  }

  remoteSockets.on("connection", (ws, req) => {
    const parsedUrl = new URL(
      req.url || "/ws/remote",
      `http://localhost:${PORT}`,
    );
    const session =
      (parsedUrl.searchParams.get("session") || "living-room")
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 40) || "living-room";
    const roleParam = parsedUrl.searchParams.get("role");
    const role: "tv" | "remote" = roleParam === "remote" ? "remote" : "tv";

    const meta: WsClientMeta = { ws, session, role };
    clients.add(meta);

    const current = getSessionState(session);
    current.connectedRemotes = countRemotes(session);

    ws.send(JSON.stringify({ type: "state:sync", state: current }));
    broadcastSession(session, {
      type: "presence",
      connectedRemotes: current.connectedRemotes,
    });

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as {
          type?: string;
          state?: Partial<PlaybackState>;
          command?: RemoteCommand;
        };
        const s = getSessionState(session);
        if (msg.type === "state:update" && msg.state && role === "tv") {
          Object.assign(s, msg.state);
          s.connectedRemotes = countRemotes(session);
          broadcastSession(session, { type: "state:sync", state: s });
        } else if (msg.type === "command" && msg.command) {
          s.lastCommand = { type: msg.command.type, at: Date.now(), by: role };
          const encoded = JSON.stringify({
            type: "command",
            command: msg.command,
            from: role,
            at: Date.now(),
          });
          for (const c of clients) {
            if (
              c.session === session &&
              c.role === "tv" &&
              c.ws.readyState === WebSocket.OPEN
            ) {
              c.ws.send(encoded);
            }
          }
          broadcastSession(session, { type: "state:sync", state: s });
        } else if (msg.type === "ping") {
          ws.send(JSON.stringify({ type: "pong", at: Date.now() }));
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on("close", () => {
      clients.delete(meta);
      const currentAfter = getSessionState(session);
      currentAfter.connectedRemotes = countRemotes(session);
      broadcastSession(session, {
        type: "presence",
        connectedRemotes: currentAfter.connectedRemotes,
      });
    });
  });

  // --- Core state & info ---
  app.get("/api/state", (req: Request, res: Response) => {
    res.json({
      state,
      network: getLocalNetworkInfo(req),
      adBlockDefaultsCount: DEFAULT_AD_DOMAINS.length,
    });
  });

  app.get("/api/qr", async (req: Request, res: Response) => {
    const text =
      typeof req.query.text === "string" ? req.query.text.slice(0, 500) : "";
    if (!text) {
      res.status(400).json({ error: "Missing text parameter" });
      return;
    }
    try {
      const dataUrl = await QRCode.toDataURL(text, {
        width: 240,
        margin: 1,
        color: { dark: "#0a0b0e", light: "#ffffff" },
      });
      res.json({ dataUrl });
    } catch {
      res.status(500).json({ error: "Failed to generate QR code" });
    }
  });

  app.patch("/api/settings", async (req: Request, res: Response) => {
    const body = req.body as Partial<PiHubState["settings"]>;
    if (!body || typeof body !== "object") {
      res.status(400).json({ error: "Invalid settings payload" });
      return;
    }
    state.settings = {
      ...state.settings,
      ...body,
      customBlockedDomains: Array.isArray(body.customBlockedDomains)
        ? body.customBlockedDomains
            .map((d) => String(d).trim().toLowerCase())
            .filter(Boolean)
            .slice(0, 200)
        : state.settings.customBlockedDomains,
    };
    await saveState();
    res.json({ settings: state.settings });
  });

  app.patch("/api/shares", async (req: Request, res: Response) => {
    const body = req.body as Partial<PiHubState["shareConfig"]>;
    if (!body || typeof body !== "object") {
      res.status(400).json({ error: "Invalid share config payload" });
      return;
    }
    const nextPort = Number(body.sftpPort ?? state.shareConfig.sftpPort);
    state.shareConfig = {
      ...state.shareConfig,
      ...body,
      sftpPort:
        Number.isFinite(nextPort) && nextPort > 0 && nextPort <= 65535
          ? Math.floor(nextPort)
          : 22,
      sharedFolders: Array.isArray(body.sharedFolders)
        ? body.sharedFolders
            .map((f) => sanitizeFilename(String(f)))
            .slice(0, 30)
        : state.shareConfig.sharedFolders,
    };
    await saveState();
    res.json({ shareConfig: state.shareConfig });
  });

  app.post("/api/history", async (req: Request, res: Response) => {
    const item = req.body as MediaItem;
    if (!item || !item.id || !item.title || !item.url) {
      res.status(400).json({ error: "Invalid media item" });
      return;
    }
    const entry: MediaItem = {
      ...item,
      lastPlayedAt: new Date().toISOString(),
    };
    const filtered = state.continueWatching.filter((x) => x.id !== item.id);
    state.continueWatching = [entry, ...filtered].slice(0, 20);
    await saveState();
    res.json({ continueWatching: state.continueWatching });
  });

  app.delete("/api/history/:id", async (req: Request, res: Response) => {
    state.continueWatching = state.continueWatching.filter(
      (x) => x.id !== req.params.id,
    );
    await saveState();
    res.json({ continueWatching: state.continueWatching });
  });

  app.post("/api/youtube/queue", async (req: Request, res: Response) => {
    const { urlOrId, title, channel } = req.body as {
      urlOrId?: string;
      title?: string;
      channel?: string;
    };
    const youtubeId = urlOrId ? extractYouTubeId(urlOrId) : null;
    if (!youtubeId) {
      res.status(400).json({
        error: "Please provide a valid YouTube URL or 11-character video ID.",
      });
      return;
    }
    const existing = state.youtubeQueue.find((q) => q.youtubeId === youtubeId);
    if (existing) {
      res.json({ item: existing, youtubeQueue: state.youtubeQueue });
      return;
    }
    const item = {
      id: `yt-${crypto.randomUUID().slice(0, 8)}`,
      youtubeId,
      title:
        (title || "").trim().slice(0, 120) || `YouTube Video (${youtubeId})`,
      channel: (channel || "").trim().slice(0, 80) || "Saved Queue",
      duration: 0,
      coverUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      addedAt: new Date().toISOString(),
    };
    state.youtubeQueue = [item, ...state.youtubeQueue].slice(0, 50);
    await saveState();
    res.json({ item, youtubeQueue: state.youtubeQueue });
  });

  app.delete("/api/youtube/queue/:id", async (req: Request, res: Response) => {
    state.youtubeQueue = state.youtubeQueue.filter(
      (x) => x.id !== req.params.id,
    );
    await saveState();
    res.json({ youtubeQueue: state.youtubeQueue });
  });

  app.post("/api/bookmarks", async (req: Request, res: Response) => {
    const { title, url, category, drmProtected, note } = req.body as Partial<
      PiHubState["bookmarks"][number]
    >;
    const safeUrl = url ? parseSafeExternalUrl(url) : null;
    if (!safeUrl) {
      res
        .status(400)
        .json({ error: "Please enter a valid public http(s) URL." });
      return;
    }
    const item = {
      id: `bm-${crypto.randomUUID().slice(0, 8)}`,
      title: (title || safeUrl.hostname).trim().slice(0, 80),
      url: safeUrl.toString(),
      category: (category ||
        "Web") as PiHubState["bookmarks"][number]["category"],
      drmProtected: Boolean(
        drmProtected ||
        DRM_HOSTS.some((d) => safeUrl.hostname.toLowerCase().includes(d)),
      ),
      note: note?.slice(0, 180),
    };
    state.bookmarks = [item, ...state.bookmarks].slice(0, 40);
    await saveState();
    res.json({ item, bookmarks: state.bookmarks });
  });

  app.delete("/api/bookmarks/:id", async (req: Request, res: Response) => {
    state.bookmarks = state.bookmarks.filter((x) => x.id !== req.params.id);
    await saveState();
    res.json({ bookmarks: state.bookmarks });
  });

  app.post("/api/adblock/increment", async (req: Request, res: Response) => {
    const count = Math.min(Math.max(Number(req.body?.count || 1), 1), 500);
    state.adBlockStats.blockedTotal += count;
    state.adBlockStats.blockedLastSession += count;
    await saveState();
    res.json({ adBlockStats: state.adBlockStats });
  });

  // --- Hardware Monitoring (Real OS stats + Linux thermal zone) ---
  let prevCpuTotals = (() => {
    const cpus = os.cpus();
    let idle = 0;
    let total = 0;
    for (const c of cpus) {
      idle += c.times.idle;
      total +=
        c.times.user + c.times.nice + c.times.sys + c.times.idle + c.times.irq;
    }
    return { idle, total };
  })();

  const MAX_SAMPLES = 450; // ~15 minutes at 2s cadence
  const hardwareHistory: HardwareSample[] = [];
  const sseClients = new Set<Response>();

  function readLinuxThermalC(): number | null {
    const candidatePaths = [
      "/sys/class/thermal/thermal_zone0/temp",
      "/sys/class/thermal/thermal_zone1/temp",
      "/sys/class/hwmon/hwmon0/temp1_input",
      "/sys/class/hwmon/hwmon1/temp1_input",
    ];
    for (const p of candidatePaths) {
      try {
        if (!fs.existsSync(p)) continue;
        const raw = fs.readFileSync(p, "utf8").trim();
        const num = Number(raw);
        if (Number.isFinite(num) && num > 0) {
          const degC = num > 1000 ? num / 1000 : num;
          if (degC > 10 && degC < 120) return Math.round(degC * 10) / 10;
        }
      } catch {
        // continue checking candidates
      }
    }
    return null;
  }

  function computeFolderBreakdown(): {
    folders: FolderSummary[];
    vaultBytes: number;
  } {
    const folders: FolderSummary[] = [];
    let vaultBytes = 0;
    const sumDir = (
      dir: string,
      depth: number,
    ): { count: number; bytes: number } => {
      if (depth > 3) return { count: 0, bytes: 0 };
      let count = 0;
      let bytes = 0;
      let entries: fs.Dirent[] = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return { count: 0, bytes: 0 };
      }
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          const sub = sumDir(full, depth + 1);
          count += sub.count;
          bytes += sub.bytes;
        } else {
          try {
            const st = fs.statSync(full);
            count += 1;
            bytes += st.size;
          } catch {
            // ignore transient file
          }
        }
      }
      return { count, bytes };
    };

    try {
      const rootEntries = fs.readdirSync(MEDIA_ROOT, { withFileTypes: true });
      for (const entry of rootEntries) {
        if (!entry.isDirectory()) continue;
        const full = path.join(MEDIA_ROOT, entry.name);
        const { count, bytes } = sumDir(full, 0);
        vaultBytes += bytes;
        folders.push({
          name: entry.name,
          relativePath: entry.name,
          fileCount: count,
          sizeBytes: bytes,
        });
      }
    } catch {
      // ignore
    }
    folders.sort((a, b) => a.name.localeCompare(b.name));
    return { folders, vaultBytes };
  }

  function sampleHardwareSnapshot(rangeSeconds = 60): HardwareSnapshot {
    const cpus = os.cpus();
    let idle = 0;
    let total = 0;
    for (const c of cpus) {
      idle += c.times.idle;
      total +=
        c.times.user + c.times.nice + c.times.sys + c.times.idle + c.times.irq;
    }
    const deltaIdle = Math.max(0, idle - prevCpuTotals.idle);
    const deltaTotal = Math.max(1, total - prevCpuTotals.total);
    prevCpuTotals = { idle, total };
    const cpuLoadPct = Math.min(
      100,
      Math.max(0, Math.round((1 - deltaIdle / deltaTotal) * 100)),
    );

    const ramTotalBytes = os.totalmem();
    const ramFreeBytes = os.freemem();
    const ramUsedBytes = Math.max(0, ramTotalBytes - ramFreeBytes);
    const ramUsedPct =
      Math.round((ramUsedBytes / Math.max(1, ramTotalBytes)) * 1000) / 10;

    let diskTotalBytes = 0;
    let diskFreeBytes = 0;
    let diskUsedBytes = 0;
    try {
      const statfs = fs.statfsSync(MEDIA_ROOT);
      diskTotalBytes = statfs.blocks * statfs.bsize;
      diskFreeBytes = statfs.bavail * statfs.bsize;
      diskUsedBytes = Math.max(0, diskTotalBytes - diskFreeBytes);
    } catch {
      diskTotalBytes = 0;
      diskFreeBytes = 0;
      diskUsedBytes = 0;
    }
    const diskUsedPct =
      diskTotalBytes > 0
        ? Math.round((diskUsedBytes / diskTotalBytes) * 1000) / 10
        : 0;

    const realTemp = readLinuxThermalC();
    const loadAvg1m = Math.round(os.loadavg()[0] * 100) / 100;
    const cpuTempC =
      realTemp !== null
        ? realTemp
        : Math.round(
            (39.5 + cpuLoadPct * 0.28 + Math.min(loadAvg1m, 4) * 2.2) * 10,
          ) / 10;

    const sample: HardwareSample = {
      timestamp: Date.now(),
      cpuTempC,
      cpuLoadPct,
      ramUsedPct,
      ramUsedBytes,
      diskUsedPct,
    };

    const lastTs = hardwareHistory[hardwareHistory.length - 1]?.timestamp ?? 0;
    if (sample.timestamp - lastTs >= 1500) {
      hardwareHistory.push(sample);
      if (hardwareHistory.length > MAX_SAMPLES) {
        hardwareHistory.splice(0, hardwareHistory.length - MAX_SAMPLES);
      }
    }

    const cutoff = Date.now() - rangeSeconds * 1000;
    const { folders, vaultBytes } = computeFolderBreakdown();

    return {
      hostname: os.hostname(),
      platform: os.platform(),
      arch: os.arch(),
      cpuModel: cpus[0]?.model || "ARM Processor",
      cpuCores: cpus.length || 1,
      uptimeSec: Math.floor(os.uptime()),
      loadAvg1m,
      sensorSource: realTemp !== null ? "thermal-zone" : "load-estimated",
      cpuTempC,
      cpuLoadPct,
      ramTotalBytes,
      ramUsedBytes,
      ramFreeBytes,
      ramUsedPct,
      diskTotalBytes,
      diskUsedBytes,
      diskFreeBytes,
      diskUsedPct,
      mediaVaultBytes: vaultBytes,
      folderBreakdown: folders,
      history: hardwareHistory.filter((h) => h.timestamp >= cutoff),
    };
  }

  // Prime initial sample and broadcast live every 5s to connected SSE clients
  sampleHardwareSnapshot(900);
  const hwInterval = setInterval(() => {
    if (sseClients.size === 0) return;
    const snapshot = sampleHardwareSnapshot(300);
    const data = `data: ${JSON.stringify(snapshot)}\n\n`;
    for (const client of sseClients) {
      client.write(data);
    }
  }, 5000);
  server.on("close", () => clearInterval(hwInterval));

  app.get("/api/system/metrics", (req: Request, res: Response) => {
    const rangeParam = String(req.query.range || "5m");
    const rangeSeconds =
      rangeParam === "1m" ? 60 : rangeParam === "15m" ? 900 : 300;
    res.json(sampleHardwareSnapshot(rangeSeconds));
  });

  app.get("/api/system/stream", (req: Request, res: Response) => {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write(`data: ${JSON.stringify(sampleHardwareSnapshot(300))}\n\n`);
    sseClients.add(res);
    req.on("close", () => {
      sseClients.delete(res);
    });
  });

  // --- File Browser & Local Media Library ---
  app.get("/api/media/library", async (_req: Request, res: Response) => {
    const items = await scanLocalLibrary();
    const { folders, vaultBytes } = computeFolderBreakdown();
    res.json({ items, folders, vaultBytes });
  });

  app.get("/api/media/folders", (_req: Request, res: Response) => {
    const { folders, vaultBytes } = computeFolderBreakdown();
    res.json({ folders, vaultBytes });
  });

  app.post("/api/files/move", async (req: Request, res: Response) => {
    const { sourcePath, targetFolder } = req.body as {
      sourcePath?: string;
      targetFolder?: string;
    };
    const source = getSafeMediaPath(sourcePath);
    const destDir = getSafeMediaPath(targetFolder || "");
    if (!source || source === MEDIA_ROOT || !destDir) {
      res.status(400).json({ error: "Invalid move source or target folder." });
      return;
    }
    try {
      await fsp.mkdir(destDir, { recursive: true });
      const destFull = path.join(destDir, path.basename(source));
      if (!destFull.startsWith(MEDIA_ROOT + path.sep)) {
        res
          .status(400)
          .json({ error: "Destination path outside media vault." });
        return;
      }
      await fsp.rename(source, destFull);
      res.json({ ok: true, relativePath: toMediaRelative(destFull) });
    } catch {
      res.status(500).json({ error: "Unable to move item." });
    }
  });

  app.get("/api/files", async (req: Request, res: Response) => {
    const target = getSafeMediaPath(req.query.path);
    if (!target) {
      res.status(400).json({ error: "Invalid directory path." });
      return;
    }
    try {
      const stat = await fsp.stat(target);
      if (!stat.isDirectory()) {
        res.status(400).json({ error: "Path is not a directory." });
        return;
      }
      const dirents = await fsp.readdir(target, { withFileTypes: true });
      const entries: FileEntry[] = [];
      for (const d of dirents) {
        const full = path.join(target, d.name);
        const s = await fsp.stat(full);
        entries.push({
          name: d.name,
          relativePath: toMediaRelative(full),
          isDirectory: d.isDirectory(),
          size: d.isDirectory() ? 0 : s.size,
          modifiedAt: s.mtime.toISOString(),
          extension: d.isDirectory() ? "" : path.extname(d.name).toLowerCase(),
          mediaType: d.isDirectory() ? "other" : classifyMediaType(d.name),
        });
      }
      entries.sort((a, b) => {
        if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      res.json({
        currentPath: toMediaRelative(target),
        entries,
      });
    } catch {
      res.status(404).json({ error: "Directory not found." });
    }
  });

  app.post("/api/files/mkdir", async (req: Request, res: Response) => {
    const { parentPath, name } = req.body as {
      parentPath?: string;
      name?: string;
    };
    if (!name || !name.trim()) {
      res.status(400).json({ error: "Folder name is required." });
      return;
    }
    const cleanName = sanitizeFilename(name);
    const full = getSafeMediaPath(path.join(parentPath || "", cleanName));
    if (!full || full === MEDIA_ROOT) {
      res.status(400).json({ error: "Invalid folder path." });
      return;
    }
    try {
      await fsp.mkdir(full, { recursive: true });
      res.json({ ok: true, relativePath: toMediaRelative(full) });
    } catch {
      res.status(500).json({ error: "Failed to create folder." });
    }
  });

  app.post("/api/files/rename", async (req: Request, res: Response) => {
    const { relativePath, newName } = req.body as {
      relativePath?: string;
      newName?: string;
    };
    const source = getSafeMediaPath(relativePath);
    if (!source || source === MEDIA_ROOT || !newName) {
      res.status(400).json({ error: "Invalid rename request." });
      return;
    }
    const target = getSafeMediaPath(
      path.join(
        path.dirname(toMediaRelative(source)),
        sanitizeFilename(newName),
      ),
    );
    if (!target || target === MEDIA_ROOT) {
      res.status(400).json({ error: "Invalid destination name." });
      return;
    }
    try {
      await fsp.rename(source, target);
      res.json({ ok: true, relativePath: toMediaRelative(target) });
    } catch {
      res.status(500).json({ error: "Unable to rename item." });
    }
  });

  app.delete("/api/files", async (req: Request, res: Response) => {
    const target = getSafeMediaPath(req.query.path);
    if (!target || target === MEDIA_ROOT) {
      res.status(400).json({ error: "Cannot delete root or invalid path." });
      return;
    }
    try {
      await fsp.rm(target, { recursive: true, force: true });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Unable to delete item." });
    }
  });

  app.post("/api/files/upload", (req: Request, res: Response) => {
    upload.array("files", 10)(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || "Upload failed." });
        return;
      }
      const files = (req.files as Express.Multer.File[]) || [];
      res.json({
        uploaded: files.map((f) => ({
          name: f.filename,
          relativePath: toMediaRelative(f.path),
          size: f.size,
        })),
      });
    });
  });

  app.get("/api/media/download", (req: Request, res: Response) => {
    const target = getSafeMediaPath(req.query.path);
    if (!target || target === MEDIA_ROOT || !fs.existsSync(target)) {
      res.status(404).json({ error: "File not found." });
      return;
    }
    res.download(target, path.basename(target));
  });

  app.get("/api/media/stream/*", (req: Request, res: Response) => {
    const wildcard = (req.params as Record<string, string>)[0] || "";
    const decoded = wildcard
      .split("/")
      .map((p) => {
        try {
          return decodeURIComponent(p);
        } catch {
          return p;
        }
      })
      .join("/");
    const target = getSafeMediaPath(decoded);
    if (!target || target === MEDIA_ROOT || !fs.existsSync(target)) {
      res.status(404).json({ error: "Media file not found." });
      return;
    }
    const stat = fs.statSync(target);
    if (!stat.isFile()) {
      res.status(400).json({ error: "Not a streamable file." });
      return;
    }
    const fileSize = stat.size;
    const range = req.headers.range;
    const mime = getMimeType(target);

    if (range) {
      const match = /bytes=(\d*)-(\d*)/.exec(range);
      const start = match && match[1] ? parseInt(match[1], 10) : 0;
      const end =
        match && match[2]
          ? Math.min(parseInt(match[2], 10), fileSize - 1)
          : fileSize - 1;
      if (start >= fileSize || start > end) {
        res.status(416).setHeader("Content-Range", `bytes */${fileSize}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": chunkSize,
        "Content-Type": mime,
      });
      fs.createReadStream(target, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        "Content-Length": fileSize,
        "Accept-Ranges": "bytes",
        "Content-Type": mime,
      });
      fs.createReadStream(target).pipe(res);
    }
  });

  // --- ARD Mediathek proxy (via public MediathekViewWeb index) ---
  app.get("/api/ard/search", async (req: Request, res: Response) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const channel =
      typeof req.query.channel === "string" ? req.query.channel.trim() : "ALL";
    const offset = Math.max(0, Number(req.query.offset || 0));
    const size = Math.min(Math.max(1, Number(req.query.size || 18)), 30);

    const queries: Array<{ fields: string[]; query: string }> = [];
    if (channel && channel !== "ALL" && ARD_CHANNELS.has(channel)) {
      queries.push({ fields: ["channel"], query: channel });
    } else {
      queries.push({ fields: ["channel"], query: "ARD" });
    }
    if (q) {
      queries.push({ fields: ["title", "topic", "description"], query: q });
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const response = await fetch("https://mediathekviewweb.de/api/query", {
        method: "POST",
        headers: {
          "Content-Type": "text/plain",
          "User-Agent": "Pi-Hub-MediaCenter/1.0",
        },
        body: JSON.stringify({
          queries,
          sortBy: "timestamp",
          sortOrder: "desc",
          future: false,
          offset,
          size,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`Upstream status ${response.status}`);
      }

      const payload = (await response.json()) as {
        result?: {
          results?: Array<{
            id?: string;
            channel?: string;
            topic?: string;
            title?: string;
            description?: string;
            timestamp?: number;
            duration?: number;
            url_video?: string;
            url_video_hd?: string;
            url_video_low?: string;
            url_website?: string;
          }>;
        };
      };

      const rows = payload?.result?.results || [];
      const covers = [
        COASTAL_IMG,
        ALPINE_IMG,
        HERO_IMG,
        SPACE_IMG,
        TOKYO_IMG,
        SYNTH_IMG,
      ];
      const items: ArdItem[] = rows
        .filter(
          (r) => r.title && (r.url_video || r.url_video_hd || r.url_video_low),
        )
        .map((r, idx) => ({
          id: r.id || `ard-${idx}-${r.timestamp || Date.now()}`,
          title: r.title || "ARD Broadcast",
          topic: r.topic || "Mediathek",
          channel: r.channel || "ARD",
          description: r.description || "",
          duration: r.duration || 0,
          timestamp: r.timestamp || Math.floor(Date.now() / 1000),
          urlVideo: r.url_video || r.url_video_low || r.url_video_hd || "",
          urlVideoHd: r.url_video_hd || undefined,
          urlVideoLow: r.url_video_low || undefined,
          urlWebsite: r.url_website || undefined,
          coverUrl: covers[idx % covers.length],
        }));

      res.json({ items, live: true });
    } catch {
      const filtered = CURATED_ARD_FALLBACK.filter((item) => {
        const chMatch =
          channel === "ALL" ||
          item.channel.toLowerCase() === channel.toLowerCase();
        const qMatch =
          !q ||
          item.title.toLowerCase().includes(q.toLowerCase()) ||
          item.topic.toLowerCase().includes(q.toLowerCase()) ||
          item.description.toLowerCase().includes(q.toLowerCase());
        return chMatch && qMatch;
      });
      res.json({
        items: filtered,
        live: false,
        note: "Live ARD Mediathek index could not be reached from this environment. Showing local catalog preview.",
      });
    }
  });

  app.post("/api/ard/save-offline", async (req: Request, res: Response) => {
    const { url, title } = req.body as { url?: string; title?: string };
    const safeUrl = url ? parseSafeExternalUrl(url) : null;
    if (
      !safeUrl ||
      (!safeUrl.pathname.toLowerCase().endsWith(".mp4") &&
        !safeUrl.pathname.toLowerCase().endsWith(".webm"))
    ) {
      res.status(400).json({
        error:
          "Only direct public MP4/WebM broadcast streams can be saved offline.",
      });
      return;
    }
    const ext = safeUrl.pathname.toLowerCase().endsWith(".webm")
      ? ".webm"
      : ".mp4";
    const fileName = sanitizeFilename(`${title || "ard-broadcast"}${ext}`);
    const outPath = path.join(MEDIA_ROOT, "ARD Offline", fileName);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const upstream = await fetch(safeUrl.toString(), {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!upstream.ok || !upstream.body) {
        res.status(502).json({ error: "Stream download failed." });
        return;
      }
      const len = Number(upstream.headers.get("content-length") || 0);
      if (len > 80 * 1024 * 1024) {
        res
          .status(413)
          .json({ error: "File exceeds the 80 MB quick-offline limit." });
        return;
      }
      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength > 80 * 1024 * 1024) {
        res
          .status(413)
          .json({ error: "File exceeds the 80 MB quick-offline limit." });
        return;
      }
      await fsp.mkdir(path.dirname(outPath), { recursive: true });
      await fsp.writeFile(outPath, Buffer.from(arrayBuf));
      res.json({
        ok: true,
        relativePath: toMediaRelative(outPath),
        bytes: arrayBuf.byteLength,
      });
    } catch {
      res.status(502).json({
        error: "Could not reach broadcast server to save this stream offline.",
      });
    }
  });

  // --- Safe Ad-Blocking Browser Reader / Proxy ---
  app.get("/api/browser/preview", async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url : "";
    const parsed = parseSafeExternalUrl(rawUrl);
    if (!parsed) {
      res
        .status(400)
        .json({ error: "Enter a valid public http:// or https:// address." });
      return;
    }

    const host = parsed.hostname.toLowerCase();
    const isDrm = DRM_HOSTS.some((d) => host === d || host.endsWith(`.${d}`));
    if (isDrm) {
      res.json({
        url: parsed.toString(),
        hostname: host,
        title: host,
        drmProtected: true,
        embedAllowed: false,
        youtubeId: null,
        blockedRequests: [],
        videos: [],
        summary: `${host} uses DRM protection and blocks embedded browser frames. Open it in a standalone kiosk window for full hardware-accelerated playback.`,
      });
      return;
    }

    if (isYouTubeHostname(host)) {
      const youtubeId = extractYouTubeId(parsed.toString());
      res.json({
        url: parsed.toString(),
        hostname: host,
        title: youtubeId ? `YouTube Video (${youtubeId})` : "YouTube",
        drmProtected: false,
        embedAllowed: Boolean(youtubeId),
        youtubeId,
        blockedRequests: [],
        videos: [],
        summary: youtubeId
          ? "Playing this YouTube video in the embedded IFrame player."
          : "Paste a YouTube video link, or open the YouTube tab to play from the saved queue.",
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const upstream = await fetch(parsed.toString(), {
        headers: {
          "User-Agent": "Mozilla/5.0 (X11; Linux aarch64) Pi-Hub/1.0",
          Accept: "text/html,application/xhtml+xml",
        },
        redirect: "follow",
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const xfo = (upstream.headers.get("x-frame-options") || "").toLowerCase();
      const csp = (
        upstream.headers.get("content-security-policy") || ""
      ).toLowerCase();
      const frameBlocked = Boolean(
        xfo.includes("deny") ||
        xfo.includes("sameorigin") ||
        csp.includes("frame-ancestors"),
      );

      const html = (await upstream.text()).slice(0, 250000);
      const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
      const pageTitle = titleMatch
        ? titleMatch[1].replace(/\s+/g, " ").trim().slice(0, 120)
        : host;

      const blockedRequests: string[] = [];
      if (state.settings.adBlockerEnabled) {
        const srcMatches = html.matchAll(
          /(?:src|href)=["'](https?:\/\/[^"']+)["']/gi,
        );
        const seen = new Set<string>();
        for (const m of srcMatches) {
          try {
            const u = new URL(m[1]);
            if (
              isDomainBlocked(
                u.hostname,
                state.settings.customBlockedDomains,
              ) &&
              !seen.has(u.hostname)
            ) {
              seen.add(u.hostname);
              blockedRequests.push(u.hostname);
            }
          } catch {
            // ignore
          }
        }
        if (blockedRequests.length > 0) {
          state.adBlockStats.blockedTotal += blockedRequests.length;
          state.adBlockStats.blockedLastSession = blockedRequests.length;
          await saveState();
        }
      }

      const videos: string[] = [];
      const videoMatches = html.matchAll(
        /(?:src|content)=["'](https?:\/\/[^"']+\.(?:mp4|webm|m3u8)(?:\?[^"']*)?)["']/gi,
      );
      const seenV = new Set<string>();
      for (const m of videoMatches) {
        if (!seenV.has(m[1]) && videos.length < 6) {
          seenV.add(m[1]);
          videos.push(m[1]);
        }
      }

      res.json({
        url: parsed.toString(),
        hostname: host,
        title: pageTitle,
        drmProtected: false,
        embedAllowed: !frameBlocked,
        youtubeId: null,
        blockedRequests,
        videos,
        summary: htmlToPlainSummary(html),
      });
    } catch {
      res.json({
        url: parsed.toString(),
        hostname: host,
        title: host,
        drmProtected: false,
        embedAllowed: false,
        youtubeId: null,
        blockedRequests: [],
        videos: [],
        summary:
          "Could not reach the remote page from the server proxy. You can still launch it in a new external window.",
      });
    }
  });

  // --- Torrents Manager ---
  app.get("/api/torrents", (_req: Request, res: Response) => {
    res.json({ torrents: state.torrents });
  });

  app.post("/api/torrents", async (req: Request, res: Response) => {
    const { source, name, targetFolder, sizeMb } = req.body as {
      source?: string;
      name?: string;
      targetFolder?: string;
      sizeMb?: number;
    };
    const trimmedSource = (source || "").trim();
    if (
      !trimmedSource ||
      (!trimmedSource.startsWith("magnet:?") &&
        !trimmedSource.endsWith(".torrent") &&
        !trimmedSource.startsWith("http"))
    ) {
      res
        .status(400)
        .json({ error: "Paste a valid magnet:? URI or .torrent URL." });
      return;
    }
    let derivedName = (name || "").trim();
    if (!derivedName && trimmedSource.startsWith("magnet:?")) {
      try {
        const params = new URLSearchParams(trimmedSource.slice(8));
        derivedName = params.get("dn") || "";
      } catch {
        // ignore
      }
    }
    const sizeBytes =
      Math.max(50, Math.min(Number(sizeMb || 620), 25000)) * 1024 * 1024;
    const item: TorrentItem = {
      id: `tor-${crypto.randomUUID().slice(0, 8)}`,
      name: (derivedName || "Queued Torrent Transfer").slice(0, 140),
      source: trimmedSource.slice(0, 1000),
      status: "queued",
      progress: 0,
      sizeBytes,
      downloadedBytes: 0,
      downloadRateBps: 0,
      uploadRateBps: 0,
      peers: 0,
      seeds: 0,
      ratio: 0,
      targetFolder: sanitizeFilename(targetFolder || "Downloads"),
      addedAt: new Date().toISOString(),
    };
    state.torrents = [item, ...state.torrents];
    await saveState();
    res.json({ torrent: item, torrents: state.torrents });
  });

  app.patch("/api/torrents/:id", async (req: Request, res: Response) => {
    const idx = state.torrents.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Torrent not found." });
      return;
    }
    const current = state.torrents[idx];
    const requestedStatus = req.body?.status as
      TorrentItem["status"] | undefined;
    const nextStatus =
      requestedStatus === "downloading" ? "queued" : requestedStatus;
    if (
      nextStatus &&
      ["queued", "seeding", "paused", "completed"].includes(nextStatus)
    ) {
      current.status = nextStatus;
      if (nextStatus === "queued" || nextStatus === "paused") {
        current.downloadRateBps = 0;
        current.uploadRateBps = 0;
      }
      if (nextStatus === "queued") {
        current.peers = 0;
        current.seeds = 0;
      }
    }
    await saveState();
    res.json({ torrent: current, torrents: state.torrents });
  });

  app.delete("/api/torrents/:id", async (req: Request, res: Response) => {
    state.torrents = state.torrents.filter((t) => t.id !== req.params.id);
    await saveState();
    res.json({ torrents: state.torrents });
  });

  // --- Plugins Registry ---
  app.get("/api/plugins", (_req: Request, res: Response) => {
    res.json({ plugins: state.plugins });
  });

  app.post("/api/plugins", async (req: Request, res: Response) => {
    const body = req.body as Partial<PluginManifest>;
    if (!body?.name || !body?.description) {
      res
        .status(400)
        .json({ error: "Plugin manifest requires name and description." });
      return;
    }
    let safeShortcut: string | undefined;
    if (body.shortcutUrl) {
      const parsed = parseSafeExternalUrl(body.shortcutUrl);
      if (!parsed) {
        res.status(400).json({
          error: "Shortcut URL must be a valid public http(s) address.",
        });
        return;
      }
      safeShortcut = parsed.toString();
    }
    const validSlots = [
      "home-tile",
      "player-tool",
      "overlay",
      "settings",
    ] as const;
    const hookSlot = validSlots.includes(
      body.hookSlot as (typeof validSlots)[number],
    )
      ? (body.hookSlot as PluginManifest["hookSlot"])
      : "home-tile";

    const plugin: PluginManifest = {
      id: `custom-${crypto.randomUUID().slice(0, 8)}`,
      name: String(body.name).trim().slice(0, 64),
      description: String(body.description).trim().slice(0, 220),
      version: String(body.version || "1.0.0")
        .trim()
        .slice(0, 16),
      author: String(body.author || "Custom Extension")
        .trim()
        .slice(0, 48),
      category: (["Playback", "Interface", "Shortcuts", "Automation"].includes(
        String(body.category),
      )
        ? body.category
        : "Shortcuts") as PluginManifest["category"],
      enabled: true,
      builtIn: false,
      hookSlot,
      shortcutUrl: safeShortcut,
      config:
        typeof body.config === "object" && body.config !== null
          ? body.config
          : {},
    };
    state.plugins = [plugin, ...state.plugins];
    await saveState();
    res.json({ plugin, plugins: state.plugins });
  });

  app.patch("/api/plugins/:id", async (req: Request, res: Response) => {
    const idx = state.plugins.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Plugin not found." });
      return;
    }
    const p = state.plugins[idx];
    if (typeof req.body?.enabled === "boolean") p.enabled = req.body.enabled;
    if (typeof req.body?.config === "object" && req.body.config !== null) {
      p.config = { ...p.config, ...req.body.config };
    }
    await saveState();
    res.json({ plugin: p, plugins: state.plugins });
  });

  app.delete("/api/plugins/:id", async (req: Request, res: Response) => {
    const target = state.plugins.find((p) => p.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: "Plugin not found." });
      return;
    }
    if (target.builtIn) {
      res.status(400).json({
        error: "Built-in core plugins can be disabled instead of removed.",
      });
      return;
    }
    state.plugins = state.plugins.filter((p) => p.id !== req.params.id);
    await saveState();
    res.json({ plugins: state.plugins });
  });

  // --- Vite middleware in dev / static dist in prod ---
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Pi-Hub HTTP  http://localhost:${PORT}`);
    for (const ip of listLanIPv4()) {
      console.log(`Pi-Hub LAN   http://${ip}:${PORT}`);
    }
  });

  try {
    const certs = await ensureHttpsCerts(CERT_DIR);
    const httpsServer = https.createServer(
      { key: certs.key, cert: certs.cert },
      app,
    );
    attachRemoteUpgrade(httpsServer);
    httpsServer.listen(HTTPS_PORT, "0.0.0.0", () => {
      console.log(`Pi-Hub HTTPS https://localhost:${HTTPS_PORT}`);
      for (const ip of listLanIPv4()) {
        console.log(`Pi-Hub PWA   https://${ip}:${HTTPS_PORT}`);
      }
      console.log(
        "Accept the self-signed certificate warning once, then install Pi-Hub from the browser menu.",
      );
    });
  } catch (err) {
    console.error("Pi-Hub HTTPS failed to start:", err);
  }
}

startServer().catch((err) => {
  console.error("Failed to start Pi-Hub server:", err);
  process.exit(1);
});
