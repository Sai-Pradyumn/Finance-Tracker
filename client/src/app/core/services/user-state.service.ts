import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

/**
 * Generic per-user state store for client-owned gamification/journal blobs
 * (gamification, challenges, …). Each blob is keyed by a slug and persisted to
 * the backend, replacing scattered `localStorage` writes.
 */
@Injectable({ providedIn: 'root' })
export class UserStateService {
  private readonly api = inject(ApiService);

  get<T>(key: string): Observable<T | null> {
    return this.api.get<T | null>(`/state/${key}`);
  }

  save<T>(key: string, data: T): Observable<T> {
    return this.api.post<T>(`/state/${key}`, data as unknown);
  }
}
