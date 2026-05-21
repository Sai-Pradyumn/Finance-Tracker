import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export type AttachmentEntityType = 'expense' | 'income' | 'transfer' | 'note' | 'vault' | 'workspace';

export interface Attachment {
  _id: string;
  entityType: AttachmentEntityType;
  entityId: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  createdAt: string;
}

interface ApiResp<T> { success: boolean; data: T; }

const BASE = `${environment.apiUrl}/attachments`;
const SERVER_ROOT = environment.apiUrl.replace('/api', '');

@Injectable({ providedIn: 'root' })
export class AttachmentService {
  private readonly http = inject(HttpClient);

  getAll(): Observable<Attachment[]> {
    return this.http.get<ApiResp<Attachment[]>>(BASE).pipe(map(r => r.data));
  }

  getByEntity(entityType: AttachmentEntityType, entityId: string): Observable<Attachment[]> {
    return this.http.get<ApiResp<Attachment[]>>(`${BASE}/${entityType}/${entityId}`)
      .pipe(map(r => r.data));
  }

  upload(entityType: AttachmentEntityType, entityId: string, file: File): Observable<Attachment> {
    const form = new FormData();
    form.append('file', file);
    form.append('entityType', entityType);
    form.append('entityId', entityId);
    return this.http.post<ApiResp<Attachment>>(BASE, form).pipe(map(r => r.data));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<ApiResp<null>>(`${BASE}/${id}`).pipe(map(() => undefined));
  }

  move(id: string, entityType: AttachmentEntityType, entityId: string): Observable<Attachment> {
    return this.http.patch<ApiResp<Attachment>>(`${BASE}/${id}/move`, { entityType, entityId })
      .pipe(map(r => r.data));
  }

  resolveUrl(url: string): string {
    if (url.startsWith('http')) return url;
    return SERVER_ROOT + url;
  }

  isImage(mimeType: string): boolean {
    return mimeType.startsWith('image/');
  }

  isPdf(mimeType: string): boolean {
    return mimeType === 'application/pdf';
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}
