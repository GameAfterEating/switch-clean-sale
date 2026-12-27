import { SalesDataset } from '../types/game';
import { isValidSalesDataset } from './filters';

const DB_NAME = 'eshop_clean_db';
const DB_VERSION = 1;
const STORE_NAME = 'datasets';
const UPLOADED_KEY = 'uploaded_sales';

export interface StoredUploadedDataset {
  dataset: SalesDataset;
  fileName: string;
  savedAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is not supported'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveUploadedDataset(
  dataset: SalesDataset,
  fileName = 'sales.json',
): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const payload: StoredUploadedDataset = {
      dataset,
      fileName,
      savedAt: Date.now(),
    };
    const req = store.put(payload, UPLOADED_KEY);
    req.onerror = () => reject(req.error ?? new Error('Failed to save dataset'));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Transaction failed'));
    };
  });
}

export async function loadUploadedDataset(): Promise<StoredUploadedDataset | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(UPLOADED_KEY);
      req.onsuccess = () => {
        const result = req.result as Partial<StoredUploadedDataset> | undefined;
        db.close();
        if (result && isValidSalesDataset(result.dataset)) {
          resolve({
            dataset: result.dataset,
            fileName: typeof result.fileName === 'string' ? result.fileName : 'sales.json',
            savedAt: typeof result.savedAt === 'number' ? result.savedAt : Date.now(),
          });
          return;
        }
        resolve(null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Failed to read dataset'));
      };
    });
  } catch {
    return null;
  }
}

export async function clearUploadedDataset(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(UPLOADED_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to clear dataset'));
    };
  });
}
