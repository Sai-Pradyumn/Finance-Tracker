import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap, map } from 'rxjs';
import { ApiService } from './api.service';
import { Notification, PaginationMeta } from '../../shared/types/index';

interface NotificationListResponse {
  notifications: Notification[];
  unreadCount: number;
  pagination: PaginationMeta;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly api = inject(ApiService);
  readonly unreadCount = signal(0);

  getNotifications(query?: { page?: number; isRead?: boolean }): Observable<{ items: Notification[]; unreadCount: number; pagination: PaginationMeta }> {
    return this.api.get<NotificationListResponse>('/notifications', query as Record<string, string | number | boolean | undefined>).pipe(
      tap(data => this.unreadCount.set(data.unreadCount)),
      map(data => ({ items: data.notifications, unreadCount: data.unreadCount, pagination: data.pagination }))
    );
  }

  markAsRead(id: string): Observable<Notification> {
    return this.api.patch<Notification>(`/notifications/${id}/read`, {}).pipe(
      tap(() => this.unreadCount.update(c => Math.max(0, c - 1)))
    );
  }

  markAllAsRead(): Observable<void> {
    return this.api.patch<void>('/notifications/read-all', {}).pipe(
      tap(() => this.unreadCount.set(0))
    );
  }

  deleteNotification(id: string): Observable<void> {
    return this.api.delete<void>(`/notifications/${id}`);
  }

  loadUnreadCount(): void {
    this.api.get<{ unreadCount: number }>('/notifications/unread-count').pipe(
      tap(data => this.unreadCount.set(data.unreadCount))
    ).subscribe({ error: () => { /* silent fail */ } });
  }
}
