import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, HardDrive, Loader2, Music, Play, Trash2, Upload, Video } from 'lucide-react';
import type { MediaItem } from '../types/pihub';
import { usePiHub } from '../context/PiHubContext';
import { SafeImage } from '../components/SafeImage';
import { formatBytes } from '../utils/format';

const OFFLINE_CACHE_NAME = 'pihub-offline-media-v1';

export function LibraryView() {
  const { playMedia, notify } = usePiHub();
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'video' | 'audio'>('all');
  const [uploading, setUploading] = useState(false);
  const [cachedUrls, setCachedUrls] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/media/library');
      if (res.ok) {
        const data = (await res.json()) as { items: MediaItem[] };
        setItems(data.items ?? []);
      }
      if ('caches' in window) {
        const cache = await caches.open(OFFLINE_CACHE_NAME);
        const keys = await cache.keys();
        setCachedUrls(new Set(keys.map((k) => new URL(k.url).pathname)));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const formData = new FormData();
      Array.from(fileList).forEach((file) => formData.append('files', file));
      const isAudioOnly = Array.from(fileList).every((f) => f.type.startsWith('audio/'));
      const dir = isAudioOnly ? 'Music' : 'Movies';
      const res = await fetch(`/api/files/upload?dir=${encodeURIComponent(dir)}`, {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as { uploaded?: Array<{ name: string }>; error?: string };
      if (!res.ok) {
        notify(data.error || 'Upload failed.', 'error');
      } else {
        notify(`Added ${data.uploaded?.length || 1} file(s) to ${dir}.`, 'success');
        await loadLibrary();
      }
    } catch {
      notify('Upload failed.', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleOfflineCache = async (item: MediaItem) => {
    if (!('caches' in window)) {
      notify('Browser offline cache is not available in this context.', 'error');
      return;
    }
    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      if (cachedUrls.has(item.url)) {
        await cache.delete(item.url);
        setCachedUrls((prev) => {
          const next = new Set(prev);
          next.delete(item.url);
          return next;
        });
        notify(`Removed "${item.title}" from browser offline cache.`);
      } else {
        await cache.add(item.url);
        setCachedUrls((prev) => new Set(prev).add(item.url));
        notify(`Cached "${item.title}" for offline playback.`, 'success');
      }
    } catch {
      notify('Could not cache file for offline use.', 'error');
    }
  };

  const handleDelete = async (item: MediaItem) => {
    if (!item.relativePath) return;
    const res = await fetch(`/api/files?path=${encodeURIComponent(item.relativePath)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      notify(`Deleted ${item.title}.`);
      loadLibrary();
    }
  };

  const filtered = items.filter((item) => filter === 'all' || item.mediaType === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--fg)] md:text-3xl">
            Offline Library
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Upload local video and audio files for byte-range streaming and browser offline caching.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
            className="flex h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0 focus-ring"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span>Upload Media</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-2">
        {(['all', 'video', 'audio'] as const).map((tab) => {
          const active = filter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-medium capitalize transition-colors focus-ring ${
                active
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--surface)] text-[var(--fg-muted)] border border-[var(--border)] hover:text-[var(--fg)]'
              }`}
            >
              {tab === 'all' ? 'All Media' : tab}
            </button>
          );
        })}
        <span className="ml-auto text-xs text-[var(--fg-muted)] tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'file' : 'files'}
        </span>
      </div>

      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center gap-2 text-sm text-[var(--fg-muted)]">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Scanning media vault…</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center">
          <HardDrive className="h-10 w-10 text-[var(--fg-muted)] opacity-50" />
          <h2 className="mt-4 font-display text-lg font-semibold text-[var(--fg)]">
            Your local vault is ready
          </h2>
          <p className="mt-1 max-w-md text-sm text-[var(--fg-muted)]">
            Upload MP4, WebM, MKV, MP3, FLAC, or WAV files here—or save broadcasts from ARD Mediathek directly for offline playback.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 flex h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:opacity-90 focus-ring"
          >
            <Upload className="h-4 w-4" />
            <span>Add First Media File</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const isCached = cachedUrls.has(item.url);
            return (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-[var(--accent)]/50"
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
                    className="h-full w-full object-cover opacity-80 transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white group-hover:bg-[var(--accent)]">
                    <Play className="h-4 w-4 fill-current translate-x-[1px]" />
                  </span>
                </button>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)] tabular-nums">
                      {item.mediaType === 'audio' ? (
                        <Music className="h-3.5 w-3.5" />
                      ) : (
                        <Video className="h-3.5 w-3.5" />
                      )}
                      <span>{item.mediaType === 'audio' ? 'Audio' : 'Video'}</span>
                      <span>·</span>
                      <span>{formatBytes(item.sizeBytes || 0)}</span>
                    </p>
                    <h3 className="mt-1 truncate font-display text-base font-semibold text-[var(--fg)]">
                      {item.title}
                    </h3>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                    <button
                      type="button"
                      onClick={() => toggleOfflineCache(item)}
                      className={`flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors focus-ring ${
                        isCached
                          ? 'text-emerald-400 hover:bg-emerald-500/10'
                          : 'text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {isCached && <Check className="h-3.5 w-3.5" />}
                      <span>{isCached ? 'Cached Offline' : 'Cache Offline'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      aria-label={`Delete ${item.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface-elevated)] hover:text-rose-400 focus-ring"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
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
