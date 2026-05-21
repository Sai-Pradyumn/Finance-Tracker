import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export interface Note {
  _id: string;
  content: string;
  color: string;
  posX: number;
  posY: number;
  width: number;
  isPinned: boolean;
  linkedDate?: string;
  canvasId?: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class NotesService {
  private readonly api = inject(ApiService);

  getAll(): Observable<Note[]> {
    return this.api.get<Note[]>('/notes');
  }

  create(data: Partial<Note>): Observable<Note> {
    return this.api.post<Note>('/notes', data);
  }

  update(id: string, data: Partial<Note>): Observable<Note> {
    return this.api.patch<Note>(`/notes/${id}`, data);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`/notes/${id}`);
  }
}
