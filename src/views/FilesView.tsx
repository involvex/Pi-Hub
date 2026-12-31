import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  Copy,
  Download,
  File,
  FileAudio,
  FileVideo,
  Folder,
  FolderPlus,
  Loader2,
  Pencil,
  Play,
  Share2,
  Terminal,
  Trash2,
  Upload,
} from "lucide-react";
import type { FileEntry } from "../types/pihub";
import { usePiHub } from "../context/PiHubContext";
import { copyText, formatBytes, formatRelativeDate } from "../utils/format";

export function FilesView() {
  const { state, network, updateShares, playMedia, notify } = usePiHub();
  const [subTab, setSubTab] = useState<"browser" | "lan" | "sftp">("browser");
  const [currentPath, setCurrentPath] = useState("");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [qrUrl, setQrUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDirectory = useCallback(async (dirPath: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/files?path=${encodeURIComponent(dirPath)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          currentPath: string;
          entries: FileEntry[];
        };
        setCurrentPath(data.currentPath);
        setEntries(data.entries);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory("");
  }, [loadDirectory]);

  useEffect(() => {
    if (!network?.origin) return;
    fetch(
      `/api/qr?text=${encodeURIComponent(network.httpsOrigin || network.origin)}`,
    )
      .then((r) => r.json())
      .then((d: { dataUrl?: string }) => {
        if (d.dataUrl) setQrUrl(d.dataUrl);
      })
      .catch(() => {});
  }, [network?.httpsOrigin, network?.origin]);

  if (!state || !network) return null;

  const { shareConfig } = state;

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const formData = new FormData();
    Array.from(fileList).forEach((f) => formData.append("files", f));
    const res = await fetch(
      `/api/files/upload?dir=${encodeURIComponent(currentPath)}`,
      {
        method: "POST",
        body: formData,
      },
    );
    if (res.ok) {
      notify("Files uploaded to vault.", "success");
      loadDirectory(currentPath);
    } else {
      notify("Upload failed.", "error");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const res = await fetch("/api/files/mkdir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentPath: currentPath, name: newFolderName }),
    });
    if (res.ok) {
      setNewFolderName("");
      setShowNewFolder(false);
      loadDirectory(currentPath);
      notify("Folder created.", "success");
    }
  };

  const handleRenameSubmit = async (relativePath: string) => {
    if (!renameValue.trim()) {
      setRenamingPath(null);
      return;
    }
    const res = await fetch("/api/files/rename", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ relativePath, newName: renameValue }),
    });
    setRenamingPath(null);
    if (res.ok) {
      loadDirectory(currentPath);
      notify("Item renamed.");
    }
  };

  const handleDelete = async (entry: FileEntry) => {
    const res = await fetch(
      `/api/files?path=${encodeURIComponent(entry.relativePath)}`,
      {
        method: "DELETE",
      },
    );
    if (res.ok) {
      loadDirectory(currentPath);
      notify(`Deleted ${entry.name}.`);
    }
  };

  const handleCopy = async (text: string, label: string) => {
    const ok = await copyText(text);
    notify(
      ok ? `Copied ${label}.` : "Clipboard unavailable.",
      ok ? "success" : "error",
    );
  };

  const pathSegments = currentPath
    ? currentPath.split("/").filter(Boolean)
    : [];
  const smbUri = `smb://${network.primaryIp}/${shareConfig.smbName}`;
  const webdavUri = `${network.origin}/api/files`;
  const sftpUri = `sftp://${shareConfig.sftpUser}@${network.primaryIp}:${shareConfig.sftpPort}${shareConfig.sftpRoot}`;
  const sftpCmd = `sftp -P ${shareConfig.sftpPort} ${shareConfig.sftpUser}@${network.primaryIp}`;

  return (
    <div className="pihub-view space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--fg)] md:text-3xl">
            Files, LAN & SFTP
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Manage your media vault, share folders over the local network, and
            configure SFTP access.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
          {(
            [
              { id: "browser", label: "File Browser", icon: Folder },
              { id: "lan", label: "LAN Share", icon: Share2 },
              { id: "sftp", label: "SFTP Access", icon: Terminal },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-ring ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* FILE BROWSER */}
      {subTab === "browser" && (
        <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3 md:px-5">
            <nav
              className="flex flex-wrap items-center gap-1 text-sm"
              aria-label="Breadcrumbs"
            >
              <button
                type="button"
                onClick={() => loadDirectory("")}
                className="font-mono text-xs font-medium text-[var(--fg)] hover:text-[var(--accent)]"
              >
                pi-media
              </button>
              {pathSegments.map((seg, i) => {
                const segPath = pathSegments.slice(0, i + 1).join("/");
                return (
                  <span key={segPath} className="flex items-center gap-1">
                    <ChevronRight className="h-3.5 w-3.5 text-[var(--fg-muted)]" />
                    <button
                      type="button"
                      onClick={() => loadDirectory(segPath)}
                      className="font-mono text-xs text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    >
                      {seg}
                    </button>
                  </span>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => handleUpload(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => setShowNewFolder((v) => !v)}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--fg)] hover:border-[var(--accent)]/60 whitespace-nowrap shrink-0 focus-ring"
              >
                <FolderPlus className="h-4 w-4" />
                <span>New Folder</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-10 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0 focus-ring"
              >
                <Upload className="h-4 w-4" />
                <span>Upload</span>
              </button>
            </div>
          </div>

          {showNewFolder && (
            <form
              onSubmit={handleCreateFolder}
              className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--bg)] px-4 py-3"
            >
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name"
                className="h-10 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--fg)] focus-ring"
              />
              <button
                type="submit"
                className="h-10 rounded-lg bg-[var(--accent)] px-4 text-xs font-semibold text-white"
              >
                Create
              </button>
            </form>
          )}

          {loading ? (
            <div className="flex min-h-[220px] items-center justify-center gap-2 text-sm text-[var(--fg-muted)]">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading folder…</span>
            </div>
          ) : entries.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-[var(--fg-muted)]">
              This folder is empty. Upload files or create a subfolder above.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {entries.map((entry) => {
                const Icon = entry.isDirectory
                  ? Folder
                  : entry.mediaType === "video"
                    ? FileVideo
                    : entry.mediaType === "audio"
                      ? FileAudio
                      : File;
                const isPlayable =
                  entry.mediaType === "video" || entry.mediaType === "audio";
                const streamUrl = `/api/media/stream/${entry.relativePath
                  .split("/")
                  .map(encodeURIComponent)
                  .join("/")}`;

                return (
                  <div
                    key={entry.relativePath}
                    className="pihub-file-row flex min-h-[58px] items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--surface-elevated)]/60 md:px-5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Icon
                        className={`h-5 w-5 shrink-0 ${
                          entry.isDirectory
                            ? "text-[var(--accent)]"
                            : "text-[var(--fg-muted)]"
                        }`}
                      />
                      {renamingPath === entry.relativePath ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleRenameSubmit(entry.relativePath);
                          }}
                          className="flex flex-1 items-center gap-2"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            className="h-9 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm text-[var(--fg)]"
                          />
                          <button
                            type="submit"
                            className="h-9 rounded-lg bg-[var(--accent)] px-3 text-xs font-medium text-white"
                          >
                            Save
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (entry.isDirectory) {
                              loadDirectory(entry.relativePath);
                            } else if (isPlayable) {
                              playMedia({
                                id: `file-${entry.relativePath}`,
                                title: entry.name.replace(/\.[^.]+$/, ""),
                                subtitle: currentPath || "Media Vault",
                                source: "local",
                                mediaType:
                                  entry.mediaType === "audio"
                                    ? "audio"
                                    : "video",
                                url: streamUrl,
                                duration: 0,
                                sizeBytes: entry.size,
                                relativePath: entry.relativePath,
                              });
                            }
                          }}
                          className="min-w-0 flex-1 text-left focus-ring rounded"
                        >
                          <p className="truncate text-sm font-medium text-[var(--fg)]">
                            {entry.name}
                          </p>
                          <p className="text-xs text-[var(--fg-muted)] tabular-nums">
                            {entry.isDirectory
                              ? "Folder"
                              : formatBytes(entry.size)}{" "}
                            · {formatRelativeDate(entry.modifiedAt)}
                          </p>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isPlayable && (
                        <button
                          type="button"
                          onClick={() =>
                            playMedia({
                              id: `file-${entry.relativePath}`,
                              title: entry.name.replace(/\.[^.]+$/, ""),
                              subtitle: currentPath || "Media Vault",
                              source: "local",
                              mediaType:
                                entry.mediaType === "audio" ? "audio" : "video",
                              url: streamUrl,
                              duration: 0,
                            })
                          }
                          aria-label={`Play ${entry.name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--accent)]"
                        >
                          <Play className="h-4 w-4" />
                        </button>
                      )}
                      {!entry.isDirectory && (
                        <a
                          href={`/api/media/download?path=${encodeURIComponent(entry.relativePath)}`}
                          aria-label={`Download ${entry.name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingPath(entry.relativePath);
                          setRenameValue(entry.name);
                        }}
                        aria-label={`Rename ${entry.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(entry)}
                        aria-label={`Delete ${entry.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* LAN FILE SHARING */}
      {subTab === "lan" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-5">
              <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold">
                    Local Network Protocols
                  </h2>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Share your Raspberry Pi vault with laptops, smart TVs, and
                    phones on the same Wi-Fi.
                  </p>
                </div>
                <span className="font-mono text-xs text-[var(--fg-muted)]">
                  {network.primaryIp}
                </span>
              </div>

              {[
                {
                  key: "smbEnabled" as const,
                  title: "Samba (SMB / Windows & macOS Finder)",
                  uri: smbUri,
                  enabled: shareConfig.smbEnabled,
                },
                {
                  key: "webdavEnabled" as const,
                  title: "WebDAV / REST Vault Endpoint",
                  uri: webdavUri,
                  enabled: shareConfig.webdavEnabled,
                },
                {
                  key: "httpShareEnabled" as const,
                  title: "HTTP Media Streaming Portal",
                  uri: network.origin,
                  enabled: shareConfig.httpShareEnabled,
                },
              ].map((row) => (
                <div
                  key={row.key}
                  className="space-y-2 border-b border-[var(--border)] pb-4 last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-[var(--fg)]">
                      {row.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateShares({ [row.key]: !row.enabled })}
                      className={`h-9 rounded-lg px-3.5 text-xs font-medium transition-colors ${
                        row.enabled
                          ? "bg-[var(--accent)] text-white"
                          : "border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)]"
                      }`}
                    >
                      {row.enabled ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
                    <code className="flex-1 truncate text-xs text-[var(--fg)]">
                      {row.uri}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(row.uri, row.title)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]"
                      aria-label={`Copy ${row.title}`}
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold">
                    Shared Folders
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Toggle write protection across network mounts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateShares({ readOnly: !shareConfig.readOnly })
                  }
                  className="h-9 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--fg)]"
                >
                  {shareConfig.readOnly ? "Read-Only" : "Read & Write"}
                </button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {shareConfig.sharedFolders.map((folder) => (
                  <span
                    key={folder}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 font-mono text-xs text-[var(--fg)]"
                  >
                    /{folder}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
            <h3 className="font-display text-base font-semibold">
              Open on Another Device
            </h3>
            <p className="mt-1 text-xs text-[var(--fg-muted)]">
              Scan to browse files from any phone or tablet on your network.
            </p>
            {qrUrl ? (
              <img
                src={qrUrl}
                alt="QR code for Pi-Hub LAN share"
                className="mt-5 h-44 w-44 rounded-xl bg-white p-2"
              />
            ) : (
              <div className="mt-5 h-44 w-44 rounded-xl bg-[var(--surface-elevated)]" />
            )}
            <p className="mt-4 font-mono text-xs text-[var(--fg-muted)] break-all">
              {network.httpsOrigin || network.origin}
            </p>
          </div>
        </div>
      )}

      {/* SFTP ACCESS */}
      {subTab === "sftp" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  SFTP Service Configuration
                </h2>
                <p className="text-xs text-[var(--fg-muted)]">
                  Connect FileZilla, Cyberduck, or terminal SFTP straight to
                  your Pi vault.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateShares({ sftpEnabled: !shareConfig.sftpEnabled })
                }
                className={`h-9 rounded-lg px-3.5 text-xs font-medium ${
                  shareConfig.sftpEnabled
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)]"
                }`}
              >
                {shareConfig.sftpEnabled ? "Enabled" : "Disabled"}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs text-[var(--fg-muted)]">
                <span>SSH Username</span>
                <input
                  type="text"
                  value={shareConfig.sftpUser}
                  onChange={(e) => updateShares({ sftpUser: e.target.value })}
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm text-[var(--fg)] focus-ring"
                />
              </label>
              <label className="space-y-1.5 text-xs text-[var(--fg-muted)]">
                <span>Port</span>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={shareConfig.sftpPort}
                  onChange={(e) =>
                    updateShares({ sftpPort: Number(e.target.value) })
                  }
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm text-[var(--fg)] tabular-nums focus-ring"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs text-[var(--fg-muted)]">
              <span>Chroot Media Directory</span>
              <input
                type="text"
                value={shareConfig.sftpRoot}
                onChange={(e) => updateShares({ sftpRoot: e.target.value })}
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm text-[var(--fg)] focus-ring"
              />
            </label>
          </div>

          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-display text-lg font-semibold">
              Quick Connect
            </h2>

            <div className="space-y-1.5">
              <span className="text-xs text-[var(--fg-muted)]">SFTP URI</span>
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
                <code className="flex-1 truncate text-xs text-[var(--fg)]">
                  {sftpUri}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(sftpUri, "SFTP URI")}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-[var(--fg-muted)]">
                Terminal Command
              </span>
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
                <code className="flex-1 truncate text-xs text-[var(--fg)]">
                  {sftpCmd}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(sftpCmd, "SFTP command")}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-[var(--fg-muted)]">
                Host Key Fingerprint (Raspberry Pi OS setup)
              </span>
              <p className="break-all rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs text-[var(--fg-muted)]">
                {network.sshFingerprint}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
