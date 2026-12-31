import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Database,
  Folder,
  FolderInput,
  FolderPlus,
  HardDrive,
  Loader2,
  Music,
  Pencil,
  Play,
  Search,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import type {
  FolderSummary,
  MediaItem,
  OfflineMediaRecord,
} from "../types/pihub";
import { usePiHub } from "../context/PiHubContext";
import { SafeImage } from "../components/SafeImage";
import { formatBytes } from "../utils/format";
import {
  deleteOfflineRecord,
  getBrowserStorageEstimate,
  getOfflineBlobUrl,
  listOfflineRecords,
  saveFileToOfflineVault,
  updateOfflineRecord,
} from "../utils/offlineStorage";

const OFFLINE_CACHE_NAME = "pihub-offline-media-v1";

interface UnifiedMediaEntry {
  key: string;
  origin: "vault" | "device";
  id: string;
  title: string;
  folder: string;
  mediaType: "video" | "audio";
  sizeBytes: number;
  url: string;
  relativePath?: string;
  coverUrl?: string;
  serverItem?: MediaItem;
  offlineMeta?: Omit<OfflineMediaRecord, "blob">;
}

export function LibraryView() {
  const { playMedia, notify } = usePiHub();
  const [serverItems, setServerItems] = useState<MediaItem[]>([]);
  const [folders, setFolders] = useState<FolderSummary[]>([]);
  const [vaultBytes, setVaultBytes] = useState(0);
  const [deviceItems, setDeviceItems] = useState<
    Array<Omit<OfflineMediaRecord, "blob">>
  >([]);
  const [storageEstimate, setStorageEstimate] = useState<{
    usage: number;
    quota: number;
  } | null>(null);
  const [cachedUrls, setCachedUrls] = useState<Set<string>>(new Set());

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadTarget, setUploadTarget] = useState<"vault" | "device">("vault");
  const [uploadFolder, setUploadFolder] = useState("Movies");

  const [originFilter, setOriginFilter] = useState<"all" | "vault" | "device">(
    "all",
  );
  const [typeFilter, setTypeFilter] = useState<"all" | "video" | "audio">(
    "all",
  );
  const [folderFilter, setFolderFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "size" | "folder">("name");

  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [movingKey, setMovingKey] = useState<string | null>(null);
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [libRes, idbList, est] = await Promise.all([
        fetch("/api/media/library")
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        listOfflineRecords().catch(() => []),
        getBrowserStorageEstimate().catch(() => null),
      ]);

      if (libRes) {
        const data = libRes as {
          items?: MediaItem[];
          folders?: FolderSummary[];
          vaultBytes?: number;
        };
        setServerItems(data.items ?? []);
        setFolders(data.folders ?? []);
        setVaultBytes(data.vaultBytes ?? 0);
      }
      setDeviceItems(idbList);
      setStorageEstimate(est);

      if ("caches" in window) {
        const cache = await caches.open(OFFLINE_CACHE_NAME);
        const keys = await cache.keys();
        setCachedUrls(new Set(keys.map((k) => new URL(k.url).pathname)));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    return () => {
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
      }
    };
  }, [loadAll]);

  const folderNames = useMemo(() => {
    const names = new Set<string>([
      "Movies",
      "Series",
      "Music",
      "ARD Offline",
      "Downloads",
    ]);
    folders.forEach((f) => names.add(f.name));
    deviceItems.forEach((d) => {
      if (d.folder) names.add(d.folder);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [folders, deviceItems]);

  const unifiedEntries = useMemo<UnifiedMediaEntry[]>(() => {
    const list: UnifiedMediaEntry[] = [];
    for (const item of serverItems) {
      const rel = item.relativePath || "";
      const folder = rel.includes("/") ? rel.split("/")[0] : "Root";
      list.push({
        key: `vault:${item.id}`,
        origin: "vault",
        id: item.id,
        title: item.title,
        folder,
        mediaType: item.mediaType,
        sizeBytes: item.sizeBytes || 0,
        url: item.url,
        relativePath: item.relativePath,
        coverUrl: item.coverUrl,
        serverItem: item,
      });
    }
    for (const rec of deviceItems) {
      list.push({
        key: `device:${rec.id}`,
        origin: "device",
        id: rec.id,
        title: rec.title,
        folder: rec.folder || "Movies",
        mediaType: rec.mediaType,
        sizeBytes: rec.sizeBytes,
        url: "",
        offlineMeta: rec,
      });
    }
    return list;
  }, [serverItems, deviceItems]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const out = unifiedEntries.filter((entry) => {
      if (originFilter !== "all" && entry.origin !== originFilter) return false;
      if (typeFilter !== "all" && entry.mediaType !== typeFilter) return false;
      if (folderFilter !== "ALL" && entry.folder !== folderFilter) return false;
      if (
        q &&
        !entry.title.toLowerCase().includes(q) &&
        !entry.folder.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    out.sort((a, b) => {
      if (sortBy === "size") return b.sizeBytes - a.sizeBytes;
      if (sortBy === "folder")
        return (
          a.folder.localeCompare(b.folder) || a.title.localeCompare(b.title)
        );
      return a.title.localeCompare(b.title);
    });
    return out;
  }, [
    unifiedEntries,
    originFilter,
    typeFilter,
    folderFilter,
    searchQuery,
    sortBy,
  ]);

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const files = Array.from(fileList);
      if (uploadTarget === "device") {
        for (const file of files) {
          await saveFileToOfflineVault(file, uploadFolder);
        }
        notify(
          `Saved ${files.length} file(s) to browser offline storage.`,
          "success",
        );
      } else {
        const formData = new FormData();
        files.forEach((f) => formData.append("files", f));
        const res = await fetch(
          `/api/files/upload?dir=${encodeURIComponent(uploadFolder)}`,
          {
            method: "POST",
            body: formData,
          },
        );
        const data = (await res.json()) as {
          uploaded?: Array<{ name: string }>;
          error?: string;
        };
        if (!res.ok) {
          notify(data.error || "Upload failed.", "error");
        } else {
          notify(
            `Stored ${data.uploaded?.length || files.length} file(s) in /${uploadFolder}.`,
            "success",
          );
        }
      }
      await loadAll();
    } catch {
      notify("Could not save media files.", "error");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handlePlayEntry = async (entry: UnifiedMediaEntry) => {
    if (entry.origin === "device") {
      const blobUrl = await getOfflineBlobUrl(entry.id);
      if (!blobUrl) {
        notify("Offline video file could not be loaded.", "error");
        return;
      }
      if (activeBlobUrlRef.current)
        URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = blobUrl;
      await updateOfflineRecord(entry.id, {
        lastPlayedAt: new Date().toISOString(),
      });
      playMedia(
        {
          id: entry.id,
          title: entry.title,
          subtitle: `${entry.folder} · Device Offline`,
          source: "local",
          mediaType: entry.mediaType,
          url: blobUrl,
          duration: 0,
          sizeBytes: entry.sizeBytes,
          offlineCached: true,
        },
        true,
      );
    } else if (entry.serverItem) {
      playMedia(entry.serverItem, true);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const res = await fetch("/api/files/mkdir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentPath: "", name: newFolderName.trim() }),
    });
    if (res.ok) {
      const data = (await res.json()) as { relativePath?: string };
      const created = data.relativePath || newFolderName.trim();
      setUploadFolder(created);
      setNewFolderName("");
      setShowNewFolder(false);
      await loadAll();
      notify(`Created folder /${created}.`, "success");
    } else {
      notify("Could not create folder.", "error");
    }
  };

  const handleMoveEntry = async (
    entry: UnifiedMediaEntry,
    destFolder: string,
  ) => {
    if (entry.origin === "device") {
      await updateOfflineRecord(entry.id, { folder: destFolder });
      setMovingKey(null);
      await loadAll();
      notify(`Moved to ${destFolder}.`, "success");
      return;
    }
    if (!entry.relativePath) return;
    const res = await fetch("/api/files/move", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourcePath: entry.relativePath,
        targetFolder: destFolder,
      }),
    });
    setMovingKey(null);
    if (res.ok) {
      await loadAll();
      notify(`Moved "${entry.title}" to /${destFolder}.`, "success");
    } else {
      notify("Could not move file.", "error");
    }
  };

  const handleRenameEntry = async (entry: UnifiedMediaEntry) => {
    const nextName = renameDraft.trim();
    if (!nextName) {
      setRenamingKey(null);
      return;
    }
    if (entry.origin === "device") {
      await updateOfflineRecord(entry.id, { title: nextName });
      setRenamingKey(null);
      await loadAll();
      notify("Renamed offline item.");
      return;
    }
    if (!entry.relativePath) return;
    const extMatch = /\.[^.]+$/.exec(entry.relativePath);
    const ext = extMatch ? extMatch[0] : "";
    const finalName = nextName.endsWith(ext) ? nextName : `${nextName}${ext}`;
    const res = await fetch("/api/files/rename", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        relativePath: entry.relativePath,
        newName: finalName,
      }),
    });
    setRenamingKey(null);
    if (res.ok) {
      await loadAll();
      notify("File renamed.");
    } else {
      notify("Could not rename file.", "error");
    }
  };

  const toggleOfflineCache = async (entry: UnifiedMediaEntry) => {
    if (entry.origin !== "vault" || !("caches" in window)) return;
    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      if (cachedUrls.has(entry.url)) {
        await cache.delete(entry.url);
        setCachedUrls((prev) => {
          const next = new Set(prev);
          next.delete(entry.url);
          return next;
        });
        notify(`Removed "${entry.title}" from browser offline cache.`);
      } else {
        await cache.add(entry.url);
        setCachedUrls((prev) => new Set(prev).add(entry.url));
        notify(`Cached "${entry.title}" for offline playback.`, "success");
      }
    } catch {
      notify("Could not cache file for offline playback.", "error");
    }
  };

  const handleDelete = async (entry: UnifiedMediaEntry) => {
    if (entry.origin === "device") {
      await deleteOfflineRecord(entry.id);
      await loadAll();
      notify(`Deleted "${entry.title}" from browser storage.`);
      return;
    }
    if (!entry.relativePath) return;
    const res = await fetch(
      `/api/files?path=${encodeURIComponent(entry.relativePath)}`,
      {
        method: "DELETE",
      },
    );
    if (res.ok) {
      await loadAll();
      notify(`Deleted "${entry.title}".`);
    }
  };

  const deviceTotalBytes = deviceItems.reduce(
    (sum, item) => sum + item.sizeBytes,
    0,
  );

  return (
    <div className="pihub-view space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--fg)] md:text-3xl">
            Offline Library & Local Storage
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Store, organize into folders, and play videos directly from your Pi
            vault or device offline storage.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewFolder((v) => !v)}
          className="flex h-11 touch-manipulation items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--fg)] hover:border-[var(--accent)]/60 whitespace-nowrap shrink-0 focus-ring"
        >
          <FolderPlus className="h-4 w-4" />
          <span>New Folder</span>
        </button>
      </div>

      {/* Storage Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-3 min-w-0">
            <HardDrive className="h-5 w-5 shrink-0 text-[var(--accent)]" />
            <div className="min-w-0">
              <p className="text-xs text-[var(--fg-muted)]">Pi Server Vault</p>
              <p className="font-display text-lg font-semibold text-[var(--fg)] tabular-nums">
                {formatBytes(vaultBytes)} · {serverItems.length} files
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-[var(--fg-muted)] shrink-0">
            {folders.length} folders
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-3 min-w-0">
            <Database className="h-5 w-5 shrink-0 text-sky-400" />
            <div className="min-w-0">
              <p className="text-xs text-[var(--fg-muted)]">
                Browser Offline Vault
              </p>
              <p className="font-display text-lg font-semibold text-[var(--fg)] tabular-nums">
                {formatBytes(deviceTotalBytes)} · {deviceItems.length} files
              </p>
            </div>
          </div>
          {storageEstimate && storageEstimate.quota > 0 && (
            <span className="text-xs font-mono text-[var(--fg-muted)] tabular-nums shrink-0">
              {formatBytes(storageEstimate.quota)} max
            </span>
          )}
        </div>
      </div>

      {showNewFolder && (
        <form
          onSubmit={handleCreateFolder}
          className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row"
        >
          <input
            type="text"
            autoFocus
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Collection or folder name (e.g. Documentaries)"
            className="h-12 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm text-[var(--fg)] focus-ring"
          />
          <button
            type="submit"
            className="h-12 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0 focus-ring"
          >
            Create Folder
          </button>
        </form>
      )}

      {/* Upload Drop/Picker Panel */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--fg-muted)] mr-1">
            Save destination:
          </span>
          <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1">
            <button
              type="button"
              onClick={() => setUploadTarget("vault")}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors touch-manipulation focus-ring ${
                uploadTarget === "vault"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              Pi Vault
            </button>
            <button
              type="button"
              onClick={() => setUploadTarget("device")}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors touch-manipulation focus-ring ${
                uploadTarget === "device"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              Browser Offline
            </button>
          </div>

          <select
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value)}
            aria-label="Target folder"
            className="h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--fg)] focus-ring"
          >
            {folderNames.map((f) => (
              <option key={f} value={f}>
                Folder: {f}
              </option>
            ))}
          </select>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,audio/*"
            multiple
            onChange={(e) => handleUpload(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0 lg:w-auto focus-ring"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            <span>
              {uploadTarget === "device"
                ? "Store Offline on Device"
                : "Upload to Pi Vault"}
            </span>
          </button>
        </div>
      </section>

      {/* Search, Source, Type & Sort Controls */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search local videos, audio, or folders…"
              className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-11 pr-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus-ring"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={originFilter}
              onChange={(e) =>
                setOriginFilter(e.target.value as "all" | "vault" | "device")
              }
              aria-label="Filter storage location"
              className="h-12 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--fg)] focus-ring"
            >
              <option value="all">All Locations</option>
              <option value="vault">Pi Server Vault</option>
              <option value="device">Browser Offline</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as "all" | "video" | "audio")
              }
              aria-label="Filter media type"
              className="h-12 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--fg)] focus-ring"
            >
              <option value="all">Video & Audio</option>
              <option value="video">Video Only</option>
              <option value="audio">Audio Only</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "name" | "size" | "folder")
              }
              aria-label="Sort media"
              className="h-12 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--fg)] focus-ring"
            >
              <option value="name">Sort: Name</option>
              <option value="size">Sort: Size</option>
              <option value="folder">Sort: Folder</option>
            </select>
          </div>
        </div>

        {/* Folder Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setFolderFilter("ALL")}
            className={`min-h-[40px] touch-manipulation rounded-xl px-4 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-ring ${
              folderFilter === "ALL"
                ? "bg-[var(--accent)] text-white"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            }`}
          >
            All Folders
          </button>
          {folderNames.map((f) => {
            const active = folderFilter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFolderFilter(f)}
                className={`flex min-h-[40px] touch-manipulation items-center gap-1.5 rounded-xl px-4 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-ring ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                <Folder className="h-3.5 w-3.5" />
                <span>{f}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Media Grid */}
      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center gap-2 text-sm text-[var(--fg-muted)]">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Scanning local vaults…</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center">
          <HardDrive className="h-10 w-10 text-[var(--fg-muted)] opacity-50" />
          <h2 className="mt-4 font-display text-lg font-semibold text-[var(--fg)]">
            No matching local media files
          </h2>
          <p className="mt-1 max-w-md text-sm text-[var(--fg-muted)]">
            Upload MP4, WebM, MKV, MP3, FLAC, or WAV files to your Pi server
            vault or store videos directly inside browser offline storage for
            instant playback without Wi-Fi.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 flex h-12 items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white hover:opacity-90 focus-ring"
          >
            <Upload className="h-4 w-4" />
            <span>Add Media File</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((entry) => {
            const isCached =
              entry.origin === "vault" && cachedUrls.has(entry.url);
            return (
              <article
                key={entry.key}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-[var(--accent)]/50"
              >
                <button
                  type="button"
                  onClick={() => handlePlayEntry(entry)}
                  className="relative aspect-video w-full overflow-hidden bg-black text-left touch-manipulation focus-ring"
                >
                  <SafeImage
                    src={entry.coverUrl}
                    alt={entry.title}
                    fallbackTitle={entry.title}
                    className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <span className="pihub-play-fab absolute bottom-3 left-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-sm group-hover:bg-[var(--accent)]">
                    <Play className="h-4 w-4 fill-current translate-x-[1px]" />
                  </span>
                </button>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)] tabular-nums">
                      {entry.mediaType === "audio" ? (
                        <Music className="h-3.5 w-3.5" />
                      ) : (
                        <Video className="h-3.5 w-3.5" />
                      )}
                      <span>{entry.folder}</span>
                      <span>·</span>
                      <span>
                        {entry.origin === "device"
                          ? "Device Offline"
                          : "Pi Vault"}
                      </span>
                      <span>·</span>
                      <span>{formatBytes(entry.sizeBytes)}</span>
                    </p>

                    {renamingKey === entry.key ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRenameEntry(entry);
                        }}
                        className="mt-2 flex items-center gap-2"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          className="h-10 min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm text-[var(--fg)]"
                        />
                        <button
                          type="submit"
                          className="h-10 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <h3 className="mt-1 truncate font-display text-base font-semibold text-[var(--fg)]">
                        {entry.title}
                      </h3>
                    )}

                    {movingKey === entry.key && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {folderNames
                          .filter((f) => f !== entry.folder)
                          .map((dest) => (
                            <button
                              key={dest}
                              type="button"
                              onClick={() => handleMoveEntry(entry, dest)}
                              className="min-h-[34px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--fg)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            >
                              → {dest}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                    {entry.origin === "vault" ? (
                      <button
                        type="button"
                        onClick={() => toggleOfflineCache(entry)}
                        className={`flex h-10 touch-manipulation items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors focus-ring ${
                          isCached
                            ? "text-emerald-400 hover:bg-emerald-500/10"
                            : "text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]"
                        }`}
                      >
                        {isCached && <Check className="h-3.5 w-3.5" />}
                        <span>{isCached ? "Cached" : "Cache"}</span>
                      </button>
                    ) : (
                      <span className="flex items-center gap-1 text-xs font-medium text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                        <span>Ready Offline</span>
                      </span>
                    )}

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setMovingKey(
                            movingKey === entry.key ? null : entry.key,
                          )
                        }
                        aria-label={`Move ${entry.title}`}
                        className="flex h-10 w-10 touch-manipulation items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)] focus-ring"
                      >
                        <FolderInput className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingKey(entry.key);
                          setRenameDraft(entry.title);
                        }}
                        aria-label={`Rename ${entry.title}`}
                        className="flex h-10 w-10 touch-manipulation items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)] focus-ring"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(entry)}
                        aria-label={`Delete ${entry.title}`}
                        className="flex h-10 w-10 touch-manipulation items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-rose-400 focus-ring"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
