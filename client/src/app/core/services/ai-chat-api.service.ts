import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export interface ChatHistoryEntry {
  role: 'user' | 'assistant';
  content: string;
}

export interface PendingApproval {
  action: string;
  description: string;
  data: Record<string, unknown>;
}

export interface AiChatResponse {
  reply: string;
  pendingApproval?: PendingApproval;
}

@Injectable({ providedIn: 'root' })
export class AiChatApiService {
  private readonly api = inject(ApiService);

  chat(
    message: string,
    history: ChatHistoryEntry[] = [],
  ): Observable<AiChatResponse> {
    return this.api.post<AiChatResponse>('/ai/chat', { message, history });
  }

  approveMutation(
    approval: PendingApproval,
    history: ChatHistoryEntry[] = [],
  ): Observable<AiChatResponse> {
    return this.api.post<AiChatResponse>('/ai/chat', {
      message: '',
      history,
      approvedMutation: { action: approval.action, data: approval.data },
    });
  }
}
