import { Injectable } from '@angular/core';
import { Observable, from, throwError } from 'rxjs';

const DB_NAME = 'FinanceTrackerDB';
const DB_VERSION = 1;

export type LocalStore = 'expenses' | 'income' | 'notes' | 'transfers' | 'budgets' | 'goals';

const STORES: LocalStore[] = ['expenses', 'income', 'notes', 'transfers', 'budgets', 'goals'];

/** The sync queue keys entities by endpoint string; for the synced set that string equals the store name. */
export function storeForEntity(entityType: string): LocalStore | null {
  return (STORES as string[]).includes(entityType) ? (entityType as LocalStore) : null;
}

@Injectable({ providedIn: 'root' })
export class LocalDbService {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        for (const store of STORES) {
          if (!db.objectStoreNames.contains(store)) {
            db.createObjectStore(store, { keyPath: '_id' });
          }
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.dbPromise;
  }

  getAll<T>(store: LocalStore): Observable<T[]> {
    return from(
      this.open().then(db => new Promise<T[]>((resolve, reject) => {
        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).getAll();
        req.onsuccess = () => resolve(req.result as T[]);
        req.onerror = () => reject(req.error);
      }))
    );
  }

  put<T extends { _id: string }>(store: LocalStore, item: T): Observable<void> {
    return from(
      this.open().then(db => new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        const req = tx.objectStore(store).put(item);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }))
    );
  }

  putMany<T extends { _id: string }>(store: LocalStore, items: T[]): Observable<void> {
    return from(
      this.open().then(db => new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        const os = tx.objectStore(store);
        for (const item of items) os.put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }))
    );
  }

  /**
   * Re-key a record after the server assigns its real id: read the temp-id row,
   * write it back under the server id (merged with any server fields), drop the old.
   */
  remapId<T extends { _id: string }>(store: LocalStore, oldId: string, server: Partial<T> & { _id: string }): Observable<void> {
    return from(
      this.open().then(db => new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        const os = tx.objectStore(store);
        const getReq = os.get(oldId);
        getReq.onsuccess = () => {
          const existing = (getReq.result as T | undefined) ?? ({} as T);
          const merged = { ...existing, ...server, _id: server._id };
          os.put(merged);
          if (oldId !== server._id) os.delete(oldId);
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }))
    );
  }

  delete(store: LocalStore, id: string): Observable<void> {
    return from(
      this.open().then(db => new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        const req = tx.objectStore(store).delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }))
    );
  }

  clear(store: LocalStore): Observable<void> {
    return from(
      this.open().then(db => new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        const req = tx.objectStore(store).clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      }))
    );
  }

  clearAll(): Observable<void> {
    return from(
      this.open().then(db => new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORES, 'readwrite');
        for (const store of STORES) tx.objectStore(store).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }))
    );
  }

  count(store: LocalStore): Observable<number> {
    return from(
      this.open().then(db => new Promise<number>((resolve, reject) => {
        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).count();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }))
    );
  }
}
