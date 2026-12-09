import { type AppWorkspaceState } from '../types/raport';

const DB_NAME = 'siraport_paud_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspaces';
const WORKSPACE_RECORD_KEY = 'primary_workspace_v1';

function openWorkspaceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error('Gagal membuka penyimpanan lokal IndexedDB.'));
  });
}

export async function loadLocalWorkspaceFromIdb(): Promise<AppWorkspaceState | null> {
  try {
    const db = await openWorkspaceDb();
    return await new Promise<AppWorkspaceState | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(WORKSPACE_RECORD_KEY);
      req.onsuccess = () => {
        const val = req.result as AppWorkspaceState | undefined;
        if (val && Array.isArray(val.students) && val.students.length > 0 && val.school) {
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveLocalWorkspaceToIdb(workspace: AppWorkspaceState): Promise<boolean> {
  try {
    const db = await openWorkspaceDb();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(workspace, WORKSPACE_RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    });
  } catch {
    return false;
  }
}
