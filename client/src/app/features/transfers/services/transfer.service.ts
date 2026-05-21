import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Transfer, PaginationMeta } from '../../../shared/types/index';

export interface TransferQuery {
  page?: number;
  limit?: number;
  transferType?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

@Injectable({ providedIn: 'root' })
export class TransferService {
  private readonly api = inject(ApiService);

  getTransfers(query?: TransferQuery): Observable<{ items: Transfer[]; pagination: PaginationMeta }> {
    return this.api.getPaginated<Transfer>('/transfers', query as Record<string, string | number | boolean | undefined>);
  }

  getTransferById(id: string): Observable<Transfer> {
    return this.api.get<Transfer>(`/transfers/${id}`);
  }

  createTransfer(data: Partial<Transfer>): Observable<Transfer> {
    return this.api.post<Transfer>('/transfers', data);
  }

  updateTransfer(id: string, data: Partial<Transfer>): Observable<Transfer> {
    return this.api.patch<Transfer>(`/transfers/${id}`, data);
  }

  deleteTransfer(id: string): Observable<void> {
    return this.api.delete<void>(`/transfers/${id}`);
  }
}
