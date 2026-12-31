export type AppRoute =
  | "home"
  | "youtube"
  | "ard"
  | "browser"
  | "library"
  | "files"
  | "torrents"
  | "remote"
  | "plugins"
  | "settings";

export type ThemePreset =
  "obsidian" | "emerald" | "amber" | "cobalt" | "daylight";

export type MediaSource = "local" | "youtube" | "ard" | "stream";

export interface MediaItem {
  id: string;
  title: string;
  subtitle?: string;
  source: MediaSource;
  mediaType: "video" | "audio";
  url: string;
  youtubeId?: string;
  coverUrl?: string;
  duration: number;
  progress?: number;
  lastPlayedAt?: string;
  channel?: string;
  description?: string;
  sizeBytes?: number;
  relativePath?: string;
  offlineCached?: boolean;
}

export interface YouTubeBookmark {
  id: string;
  youtubeId: string;
  title: string;
  channel: string;
  duration: number;
  coverUrl: string;
  addedAt: string;
}

export interface ArdItem {
  id: string;
  title: string;
  topic: string;
  channel: string;
  description: string;
  duration: number;
  timestamp: number;
  urlVideo: string;
  urlVideoHd?: string;
  urlVideoLow?: string;
  urlWebsite?: string;
  coverUrl?: string;
}

export interface BrowserBookmark {
  id: string;
  title: string;
  url: string;
  category: "Streaming" | "Broadcast" | "Video" | "Web";
  drmProtected?: boolean;
  note?: string;
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  history: string[];
  historyIndex: number;
}

export interface FileEntry {
  name: string;
  relativePath: string;
  isDirectory: boolean;
  size: number;
  modifiedAt: string;
  extension: string;
  mediaType: "video" | "audio" | "image" | "subtitle" | "other";
}

export interface ShareConfig {
  smbEnabled: boolean;
  smbName: string;
  webdavEnabled: boolean;
  httpShareEnabled: boolean;
  sftpEnabled: boolean;
  sftpPort: number;
  sftpUser: string;
  sftpRoot: string;
  readOnly: boolean;
  sharedFolders: string[];
}

export type TorrentStatus =
  "queued" | "downloading" | "seeding" | "paused" | "completed";

export interface TorrentItem {
  id: string;
  name: string;
  source: string;
  status: TorrentStatus;
  progress: number;
  sizeBytes: number;
  downloadedBytes: number;
  downloadRateBps: number;
  uploadRateBps: number;
  peers: number;
  seeds: number;
  ratio: number;
  targetFolder: string;
  addedAt: string;
}

export interface PluginManifest {
  id: string;
  name: string;
  description: string;
  version: string;
  author: string;
  category: "Playback" | "Interface" | "Shortcuts" | "Automation";
  enabled: boolean;
  builtIn: boolean;
  hookSlot: "home-tile" | "player-tool" | "overlay" | "settings";
  config: Record<string, string | number | boolean>;
  shortcutUrl?: string;
}

export interface PiHubSettings {
  deviceName: string;
  themePreset: ThemePreset;
  customAccent: string;
  darkMode: boolean;
  density: "touch" | "tv";
  startupRoute: AppRoute;
  autoFullscreen: boolean;
  resumeLastMedia: boolean;
  restoreBrowserTabs: boolean;
  startLanShareOnBoot: boolean;
  startSftpOnBoot: boolean;
  startTorrentOnBoot: boolean;
  adBlockerEnabled: boolean;
  customBlockedDomains: string[];
  globalDownloadLimitKbps: number;
  globalUploadLimitKbps: number;
  defaultVolume: number;
  autoSkipIntros: boolean;
  hardwareDecodeHint: boolean;
  showOfflineOnly: boolean;
}

export interface PiHubState {
  settings: PiHubSettings;
  shareConfig: ShareConfig;
  continueWatching: MediaItem[];
  youtubeQueue: YouTubeBookmark[];
  bookmarks: BrowserBookmark[];
  torrents: TorrentItem[];
  plugins: PluginManifest[];
  adBlockStats: {
    blockedTotal: number;
    blockedLastSession: number;
  };
}

export interface PlaybackState {
  activeMedia: MediaItem | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  theaterMode: boolean;
  sleepTimerEndsAt: number | null;
  subtitleOffsetSec: number;
  activeRoute: AppRoute;
  connectedRemotes: number;
  lastCommand?: {
    type: string;
    at: number;
    by?: string;
  };
}

export interface RemoteCommand {
  type:
    | "toggle-play"
    | "play"
    | "pause"
    | "seek"
    | "seek-relative"
    | "set-volume"
    | "toggle-mute"
    | "navigate"
    | "dpad"
    | "load-youtube"
    | "play-media"
    | "toggle-theater"
    | "set-sleep-timer"
    | "stop";
  value?: unknown;
}

export interface HardwareSample {
  timestamp: number;
  cpuTempC: number;
  cpuLoadPct: number;
  ramUsedPct: number;
  ramUsedBytes: number;
  diskUsedPct: number;
}

export interface FolderSummary {
  name: string;
  relativePath: string;
  fileCount: number;
  sizeBytes: number;
}

export interface HardwareSnapshot {
  hostname: string;
  platform: string;
  arch: string;
  cpuModel: string;
  cpuCores: number;
  uptimeSec: number;
  loadAvg1m: number;
  sensorSource: "thermal-zone" | "load-estimated";
  cpuTempC: number;
  cpuLoadPct: number;
  ramTotalBytes: number;
  ramUsedBytes: number;
  ramFreeBytes: number;
  ramUsedPct: number;
  diskTotalBytes: number;
  diskUsedBytes: number;
  diskFreeBytes: number;
  diskUsedPct: number;
  mediaVaultBytes: number;
  folderBreakdown: FolderSummary[];
  history: HardwareSample[];
}

export interface OfflineMediaRecord {
  id: string;
  title: string;
  folder: string;
  mediaType: "video" | "audio";
  mimeType: string;
  sizeBytes: number;
  duration: number;
  addedAt: string;
  lastPlayedAt?: string;
  progress?: number;
  blob?: Blob;
}
