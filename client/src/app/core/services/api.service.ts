import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiSuccessResponse, PaginationMeta, ListResult, ListSummary } from '../../shared/types/index';

const EMPTY_SUMMARY: ListSummary = { sum: 0, count: 0, avg: 0, min: 0, max: 0 };
const EMPTY_PAGINATION: PaginationMeta = { total: 0, page: 1, limit: 20, pages: 0 };

@Injectable({ providedIn: 'root' })
export class ApiService {
  protected readonly http = inject(HttpClient);
  readonly baseUrl = environment.apiUrl;

  protected buildParams(query: Record<string, string | number | boolean | undefined>): HttpParams {
    let params = new HttpParams();
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null && val !== '') {
        params = params.set(key, String(val));
      }
    }
    return params;
  }

  get<T>(path: string, query?: Record<string, string | number | boolean | undefined>): Observable<T> {
    const params = query ? this.buildParams(query) : undefined;
    return this.http.get<ApiSuccessResponse<T>>(`${this.baseUrl}${path}`, { params }).pipe(map(r => r.data));
  }

  post<T>(path: string, body: unknown): Observable<T> {
    return this.http.post<ApiSuccessResponse<T>>(`${this.baseUrl}${path}`, body).pipe(map(r => r.data));
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.http.patch<ApiSuccessResponse<T>>(`${this.baseUrl}${path}`, body).pipe(map(r => r.data));
  }

  delete<T = void>(path: string): Observable<T> {
    return this.http.delete<ApiSuccessResponse<T>>(`${this.baseUrl}${path}`).pipe(map(r => r.data));
  }

  getPaginated<T>(path: string, query?: Record<string, string | number | boolean | undefined>): Observable<{ items: T[]; pagination: PaginationMeta }> {
    const params = query ? this.buildParams(query) : undefined;
    return this.http.get<ApiSuccessResponse<T[]>>(`${this.baseUrl}${path}`, { params }).pipe(
      map(r => ({ items: r.data, pagination: r.pagination ?? { ...EMPTY_PAGINATION } }))
    );
  }

  /**
   * Standard list fetch for the Module Completeness Standard: returns the page
   * of items, paging meta, and the full-set `summary` aggregate (totals across
   * every page) in one envelope.
   */
  getList<T>(path: string, query?: Record<string, string | number | boolean | undefined>): Observable<ListResult<T>> {
    const params = query ? this.buildParams(query) : undefined;
    return this.http.get<ApiSuccessResponse<T[]>>(`${this.baseUrl}${path}`, { params }).pipe(
      map(r => ({
        items: r.data,
        pagination: r.pagination ?? { ...EMPTY_PAGINATION },
        summary: r.summary ?? { ...EMPTY_SUMMARY },
      }))
    );
  }
}
