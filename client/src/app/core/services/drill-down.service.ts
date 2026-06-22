import { Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { ListResult } from '../../shared/types/index';
import { RawQuery } from './list-query.util';
import { SortOption } from '../../shared/components/list-toolbar/list-toolbar.component';

/**
 * Powers the End-to-End Interaction & Drill-Down Standard: any number, chart
 * segment or KPI can open the same overlay listing the records behind it,
 * pre-filtered, with its own search/sort/period/totals — without each caller
 * re-implementing a list.
 *
 * A caller maps its entity to the normalized `DrillRow` shape and provides a
 * `fetch` (usually `entityStore.list`). The single <app-drill-down-host> in the
 * app shell renders the overlay.
 */

export interface DrillRow {
  _id: string;
  title: string;
  amount?: number;
  /** ISO date string shown as the row's timestamp */
  date?: string;
  subtitle?: string;
  /** emoji/glyph shown in the leading icon slot */
  glyph?: string;
  /** accent color for the amount (e.g. red for expense, green for income) */
  tone?: string;
}

export interface DrillFullView {
  route: string | unknown[];
  queryParams?: Record<string, string | number | boolean | null>;
  label?: string;
}

export interface DrillDownConfig {
  title: string;
  subtitle?: string;
  tone?: 'coral' | 'teal' | 'violet' | 'gold' | 'neutral';
  /** fetch one page of normalized rows for the given query params */
  fetch: (params: RawQuery) => Observable<ListResult<DrillRow>>;
  /** filters/period/sort seeded when the overlay opens (e.g. { categoryId, startDate, endDate }) */
  initialParams?: RawQuery;
  /** sort options offered in the overlay toolbar */
  sorts?: SortOption[];
  defaultSort?: string;
  /** show the period navigator inside the overlay (default: true if a date range is seeded) */
  hasPeriod?: boolean;
  /** label for the summary "total" figure */
  totalLabel?: string;
  /** "open full view" escape hatch */
  fullView?: DrillFullView;
  /** optional row click handler (e.g. open the editor) */
  onRowClick?: (row: DrillRow) => void;
  /** caption when there are no matching rows */
  emptyText?: string;
}

@Injectable({ providedIn: 'root' })
export class DrillDownService {
  readonly config = signal<DrillDownConfig | null>(null);
  /** bumped each open so the host re-seeds even for an identical config object */
  readonly opened = signal(0);

  open(config: DrillDownConfig): void {
    this.config.set(config);
    this.opened.update(n => n + 1);
  }

  close(): void {
    this.config.set(null);
  }
}
