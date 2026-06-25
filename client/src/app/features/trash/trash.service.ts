import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

export type TrashItemType = 'expense' | 'income' | 'budget' | 'goal' | 'subscription' | 'debt' | 'networth' | 'transfer' | 'note' | 'investment';

export interface TrashItem {
  _id: string;
  [key: string]: unknown;
  deletedAt?: string;
}

export interface TrashData {
  grouped: Partial<Record<TrashItemType, TrashItem[]>>;
  totalCount: number;
}

@Injectable({ providedIn: 'root' })
export class TrashService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/trash`;

  listAll(): Observable<TrashData> {
    return this.http.get<{ success: boolean; data: TrashData }>(this.base).pipe(map(r => r.data));
  }

  restore(type: TrashItemType, id: string): Observable<TrashItem> {
    return this.http.post<{ success: boolean; data: TrashItem }>(`${this.base}/${type}/${id}/restore`, {}).pipe(map(r => r.data));
  }

  permanentDelete(type: TrashItemType, id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${type}/${id}`);
  }

  emptyTrash(): Observable<void> {
    return this.http.delete<void>(`${this.base}/empty`);
  }
}
