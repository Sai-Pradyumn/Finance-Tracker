import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SpendingRuleAction {
  categoryId?: string;
  tags?: string[];
}

export interface SpendingRule {
  _id: string;
  name: string;
  pattern: string;
  matchField: 'title' | 'notes' | 'both';
  isRegex: boolean;
  action: SpendingRuleAction;
  priority: number;
  isActive: boolean;
  createdAt: string;
}

export type CreateSpendingRule = Omit<SpendingRule, '_id' | 'createdAt'>;

interface ApiResp<T> { success: boolean; data: T; }

const BASE = `${environment.apiUrl}/spending-rules`;

@Injectable({ providedIn: 'root' })
export class SpendingRulesService {
  private readonly http = inject(HttpClient);

  getAll(): Observable<SpendingRule[]> {
    return this.http.get<ApiResp<SpendingRule[]>>(BASE).pipe(map(r => r.data));
  }

  create(data: CreateSpendingRule): Observable<SpendingRule> {
    return this.http.post<ApiResp<SpendingRule>>(BASE, data).pipe(map(r => r.data));
  }

  update(id: string, data: Partial<CreateSpendingRule>): Observable<SpendingRule> {
    return this.http.patch<ApiResp<SpendingRule>>(`${BASE}/${id}`, data).pipe(map(r => r.data));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<ApiResp<null>>(`${BASE}/${id}`).pipe(map(() => undefined));
  }

  test(text: string): Observable<{ matched: SpendingRule[]; text: string }> {
    return this.http.get<ApiResp<{ matched: SpendingRule[]; text: string }>>(
      `${BASE}/test?text=${encodeURIComponent(text)}`
    ).pipe(map(r => r.data));
  }

  applyRules(title: string, notes: string, rules: SpendingRule[]): SpendingRule | null {
    const active = rules.filter(r => r.isActive).sort((a, b) => b.priority - a.priority);
    for (const rule of active) {
      const fields: string[] = [];
      if (rule.matchField === 'title' || rule.matchField === 'both') fields.push(title);
      if (rule.matchField === 'notes'  || rule.matchField === 'both') fields.push(notes);
      const haystack = fields.join(' ');
      try {
        const matches = rule.isRegex
          ? new RegExp(rule.pattern, 'i').test(haystack)
          : haystack.toLowerCase().includes(rule.pattern.toLowerCase());
        if (matches) return rule;
      } catch { /* invalid regex */ }
    }
    return null;
  }
}
