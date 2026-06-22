import { Injectable, inject } from '@angular/core';
import { Observable, of, switchMap, map } from 'rxjs';
import { ApiService } from './api.service';
import { LocalDbService, LocalStore } from './local-db.service';
import { StorageModeService } from './storage-mode.service';
import { ListResult } from '../../shared/types/index';
import { applyListQuery, LocalListConfig, RawQuery } from './list-query.util';

/**
 * The single data-access seam every core feature service goes through. It
 * dispatches by the user's chosen storage mode:
 *   - `server` → talk to the REST API (default behaviour),
 *   - `local`  → read/write IndexedDB only (works fully offline, not synced),
 *   - `hybrid` → read local-first for instant UX, write local AND enqueue a
 *                background sync to the server (flushed in Phase 3).
 *
 * This is the keystone that turns the existing (but unused) offline
 * infrastructure into a real round-trip. Feature services create one store per
 * entity via `EntityStoreService.for(...)`.
 */

export interface EntityStoreConfig {
  /** REST endpoint, e.g. '/expenses' */
  endpoint: string;
  /** IndexedDB store name; omit for server-only entities (always hit the API) */
  store?: LocalStore;
  /** client-side filter/sort config for local & hybrid reads */
  list?: LocalListConfig;
}

export interface Identified {
  _id: string;
  isDeleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

@Injectable({ providedIn: 'root' })
export class EntityStoreService {
  private readonly api = inject(ApiService);
  private readonly localDb = inject(LocalDbService);
  private readonly mode = inject(StorageModeService);

  for<T extends Identified>(config: EntityStoreConfig): EntityStore<T> {
    return new EntityStore<T>(config, this.api, this.localDb, this.mode);
  }
}

export class EntityStore<T extends Identified> {
  /** queue entityType is the endpoint without its leading slash, e.g. 'expenses' */
  private readonly entityType: string;

  constructor(
    private readonly config: EntityStoreConfig,
    private readonly api: ApiService,
    private readonly localDb: LocalDbService,
    private readonly mode: StorageModeService,
  ) {
    this.entityType = config.endpoint.replace(/^\//, '');
  }

  private get usesLocal(): boolean {
    const m = this.mode.mode();
    return !!this.config.store && (m === 'local' || m === 'hybrid');
  }

  private get enqueues(): boolean {
    return !!this.config.store && this.mode.mode() === 'hybrid';
  }

  list(query: RawQuery = {}): Observable<ListResult<T>> {
    if (!this.usesLocal) return this.api.getList<T>(this.config.endpoint, query);
    return this.localDb.getAll<T>(this.config.store!).pipe(
      map(items => applyListQuery<T>(items, query, this.config.list ?? {}))
    );
  }

  getById(id: string): Observable<T> {
    if (!this.usesLocal) return this.api.get<T>(`${this.config.endpoint}/${id}`);
    return this.localDb.getAll<T>(this.config.store!).pipe(
      map(items => items.find(i => i._id === id) as T)
    );
  }

  create(data: Partial<T>): Observable<T> {
    if (!this.usesLocal) return this.api.post<T>(this.config.endpoint, data);
    const now = new Date().toISOString();
    const entity = { ...data, _id: this.newId(), createdAt: now, updatedAt: now } as T;
    return this.localDb.put(this.config.store!, entity).pipe(
      switchMap(() => {
        if (this.enqueues) {
          this.mode.enqueue({ id: entity._id, action: 'create', entityType: this.entityType, payload: data });
        }
        return of(entity);
      })
    );
  }

  update(id: string, data: Partial<T>): Observable<T> {
    if (!this.usesLocal) return this.api.patch<T>(`${this.config.endpoint}/${id}`, data);
    return this.localDb.getAll<T>(this.config.store!).pipe(
      switchMap(items => {
        const existing = items.find(i => i._id === id) ?? ({ _id: id } as T);
        const entity = { ...existing, ...data, _id: id, updatedAt: new Date().toISOString() } as T;
        return this.localDb.put(this.config.store!, entity).pipe(
          switchMap(() => {
            if (this.enqueues) {
              this.mode.enqueue({ id, action: 'update', entityType: this.entityType, payload: data });
            }
            return of(entity);
          })
        );
      })
    );
  }

  remove(id: string): Observable<void> {
    if (!this.usesLocal) return this.api.delete<void>(`${this.config.endpoint}/${id}`);
    return this.localDb.delete(this.config.store!, id).pipe(
      switchMap(() => {
        if (this.enqueues) {
          this.mode.enqueue({ id, action: 'delete', entityType: this.entityType, payload: null });
        }
        return of(void 0);
      })
    );
  }

  private newId(): string {
    return (globalThis.crypto?.randomUUID?.() ?? `local_${Date.now()}_${Math.random().toString(36).slice(2)}`);
  }
}
