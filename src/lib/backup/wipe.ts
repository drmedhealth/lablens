import { DB_NAME, resetDatabaseConnection } from "@/lib/db/database";

/** localStorage keys owned by LabLens (prefix) plus next-themes' theme key. */
export const APP_STORAGE_PREFIX = "lablens.";
export const THEME_STORAGE_KEY = "theme";

/** Keys in a storage area that belong to LabLens. */
export function appStorageKeys(storage: Pick<Storage, "length" | "key">): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && (key.startsWith(APP_STORAGE_PREFIX) || key === THEME_STORAGE_KEY)) keys.push(key);
  }
  return keys;
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return resolve();
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error("Could not delete the local database"));
    // Another tab holds the database open; it is deleted once that tab closes.
    req.onblocked = () => resolve();
  });
}

/**
 * Deletes everything LabLens stored in this browser: the IndexedDB database
 * (reports and the device encryption key, which makes any saved API key
 * unreadable), localStorage and sessionStorage entries (settings, encrypted
 * keys, theme, flags), Cache Storage, and the service worker registration.
 */
export async function deleteAllLocalData(): Promise<void> {
  await resetDatabaseConnection();
  await deleteDatabase(DB_NAME);

  for (const storage of [globalThis.localStorage, globalThis.sessionStorage]) {
    if (!storage) continue;
    for (const key of appStorageKeys(storage)) storage.removeItem(key);
  }

  if (typeof caches !== "undefined") {
    const names = await caches.keys();
    await Promise.all(names.map((name) => caches.delete(name)));
  }

  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((r) => r.unregister()));
  }
}
