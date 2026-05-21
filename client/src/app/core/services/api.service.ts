import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiSuccessResponse, PaginationMeta } from '../../shared/types/index';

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
      map(r => ({ items: r.data, pagination: r.pagination! }))
    );
  }
}
