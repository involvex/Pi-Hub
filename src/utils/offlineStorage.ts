import type { OfflineMediaRecord } from "../types/pihub";

const DB_NAME = "pihub-local-vault-v1";
const DB_VERSION = 1;
const STORE_NAME = "media-files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("folder", "folder", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listOfflineRecords(): Promise<
  Array<Omit<OfflineMediaRecord, "blob">>
> {
  if (!("indexedDB" in window)) return [];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result as OfflineMediaRecord[]).map(
        ({ blob: _blob, ...meta }) => meta,
      );
      rows.sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt));
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveFileToOfflineVault(
  file: File,
  folder: string,
  title?: string,
): Promise<Omit<OfflineMediaRecord, "blob">> {
  const db = await openDb();
  const id = `idb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const mediaType: "video" | "audio" = file.type.startsWith("audio/")
    ? "audio"
    : "video";
  const record: OfflineMediaRecord = {
    id,
    title: (title || file.name.replace(/\.[^.]+$/, ""))
      .replace(/[._-]+/g, " ")
      .trim(),
    folder: folder || (mediaType === "audio" ? "Music" : "Movies"),
    mediaType,
    mimeType: file.type || (mediaType === "audio" ? "audio/mpeg" : "video/mp4"),
    sizeBytes: file.size,
    duration: 0,
    addedAt: new Date().toISOString(),
    blob: file,
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  const { blob: _blob, ...meta } = record;
  return meta;
}

export async function getOfflineBlobUrl(id: string): Promise<string | null> {
  if (!("indexedDB" in window)) return null;
  const db = await openDb();
  const record = await new Promise<OfflineMediaRecord | undefined>(
    (resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () =>
        resolve(req.result as OfflineMediaRecord | undefined);
      req.onerror = () => reject(req.error);
    },
  );
  if (!record?.blob) return null;
  return URL.createObjectURL(record.blob);
}

export async function updateOfflineRecord(
  id: string,
  patch: Partial<
    Pick<OfflineMediaRecord, "title" | "folder" | "progress" | "lastPlayedAt">
  >,
): Promise<void> {
  const db = await openDb();
  const existing = await new Promise<OfflineMediaRecord | undefined>(
    (resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () =>
        resolve(req.result as OfflineMediaRecord | undefined);
      req.onerror = () => reject(req.error);
    },
  );
  if (!existing) return;
  const updated: OfflineMediaRecord = { ...existing, ...patch };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(updated);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteOfflineRecord(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getBrowserStorageEstimate(): Promise<{
  usage: number;
  quota: number;
} | null> {
  if (!navigator.storage || !navigator.storage.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    return {
      usage: est.usage ?? 0,
      quota: est.quota ?? 0,
    };
  } catch {
    return null;
  }
}
