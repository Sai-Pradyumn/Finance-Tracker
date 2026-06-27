import { Component, computed, input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SearchInputComponent } from '../search-input/search-input.component';
import { SelectDropdownComponent, SelectOption } from '../select-dropdown/select-dropdown.component';
import { DateRangeComponent } from '../date-range/date-range.component';
import { ListQueryController, PERIOD_OPTIONS, PeriodPreset } from '../../../core/services/list-query.controller';

export interface SortOption { value: string; label: string; }

/**
 * The standard list toolbar — period navigator + presets, deep search, sort,
 * projected module filters, and active-filter chips, all driven by a shared
 * ListQueryController and themed to the host module's accent. Uses the shared
 * select-dropdown so every control looks identical across the app.
 */
@Component({
  selector: 'app-list-toolbar',
  standalone: true,
  imports: [FormsModule, SearchInputComponent, SelectDropdownComponent, DateRangeComponent],
  styles: [`
    .tb { display: flex; flex-direction: column; gap: 0.85rem; }
    .tb-row { display: flex; flex-wrap: wrap; gap: 0.625rem; align-items: center; }
    .tb-period { display: inline-flex; align-items: center; gap: 0.35rem; }
    .tb-nav {
      width: 2.1rem; height: 2.1rem; border-radius: 0.7rem; display: flex; align-items: center; justify-content: center;
      border: 1.5px solid color-mix(in srgb, var(--ft-accent) 18%, transparent); background: var(--color-surface);
      color: var(--color-text-secondary); cursor: pointer; font-size: 1rem; line-height: 1;
      transition: border-color 0.18s ease, color 0.18s ease, transform 0.18s cubic-bezier(0.34,1.56,0.64,1);
    }
    .tb-nav:hover { border-color: var(--ft-accent); color: var(--ft-accent); transform: translateY(-1px); }
    .tb-nav:active { transform: scale(0.92); }
    .tb-order {
      width: 2.4rem; height: 2.6rem; border-radius: 0.7rem; display: flex; align-items: center; justify-content: center;
      border: 1.5px solid color-mix(in srgb, var(--ft-accent) 18%, transparent); background: var(--color-surface);
      color: var(--ft-accent); cursor: pointer; font-size: 1.05rem; font-weight: 800;
      transition: border-color 0.18s ease, transform 0.18s cubic-bezier(0.34,1.56,0.64,1), background 0.18s ease;
    }
    .tb-order:hover { border-color: var(--ft-accent); background: color-mix(in srgb, var(--ft-accent) 8%, transparent); transform: translateY(-1px); }
    .tb-date {
      width: auto; padding: 0.6rem 0.65rem; font-size: 0.83rem; border-radius: 0.75rem;
      border: 1.5px solid color-mix(in srgb, var(--ft-accent) 18%, transparent); background: var(--color-surface); color: var(--color-text-primary);
      transition: border-color 0.18s ease, box-shadow 0.18s ease;
    }
    .tb-date:focus { outline: none; border-color: var(--ft-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ft-accent) 12%, transparent); }
    .tb-filters { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; }
    .tb-chips { display: flex; flex-wrap: wrap; gap: 0.45rem; align-items: center; }
    .tb-chip {
      display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.3rem 0.7rem; border-radius: 99px;
      font-size: 0.74rem; font-weight: 700; cursor: pointer;
      background: color-mix(in srgb, var(--ft-accent) 10%, transparent); color: var(--ft-accent);
      border: 1px solid color-mix(in srgb, var(--ft-accent) 22%, transparent);
      transition: background 0.15s ease, transform 0.15s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.15s ease;
      animation: chipIn 0.22s cubic-bezier(0.34,1.56,0.64,1);
    }
    .tb-chip:hover { background: color-mix(in srgb, var(--ft-accent) 16%, transparent); transform: translateY(-1px); box-shadow: 0 4px 12px color-mix(in srgb, var(--ft-accent) 18%, transparent); }
    .tb-chip .x { opacity: 0.6; transition: opacity 0.15s ease, transform 0.15s ease; }
    .tb-chip:hover .x { opacity: 1; transform: rotate(90deg); }
    .tb-clear { font-size: 0.78rem; font-weight: 700; color: var(--ft-accent); background: none; border: none; cursor: pointer; padding: 0.2rem 0.4rem; border-radius: 0.5rem; transition: background 0.15s ease; }
    .tb-clear:hover { background: color-mix(in srgb, var(--ft-accent) 9%, transparent); }
    .tb-w-period { width: 9.5rem; } .tb-w-sort { width: 11rem; }
    @keyframes chipIn { from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: scale(1); } }
    @media (max-width: 640px) { .tb-w-period, .tb-w-sort { width: 100%; } }
  `],
  template: `
    <div class="tb" [style.--ft-accent]="accent()">
      <div class="tb-row">

        @if (showPeriod()) {
          <div class="tb-period">
            @if (lq().preset() === 'month') {
              <button type="button" class="tb-nav" aria-label="Previous month" (click)="lq().prevMonth()">‹</button>
            }
            <div class="tb-w-period">
              <app-select-dropdown [accent]="accent()" [allowEmpty]="false" [options]="periodOptions"
                                   [ngModel]="lq().preset()" (changed)="onPeriod($event)" />
            </div>
            @if (lq().preset() === 'month') {
              <button type="button" class="tb-nav" aria-label="Next month" (click)="lq().nextMonth()">›</button>
            }
          </div>
          @if (lq().preset() === 'custom') {
            <div style="width: 15rem;">
              <app-date-range [accent]="accent()" [startDate]="customStart()" [endDate]="customEnd()"
                              (startDateChange)="onRangeStart($event)" (endDateChange)="onRangeEnd($event)" />
            </div>
          }
        }

        <div style="flex:1 1 12rem;min-width:10rem;">
          <app-search-input [placeholder]="searchPlaceholder()" [(ngModel)]="searchText" (searched)="lq().setSearch($event)" />
        </div>

        @if (sorts().length) {
          <div class="tb-w-sort">
            <app-select-dropdown [accent]="accent()" [allowEmpty]="false" [options]="sortOptions()"
                                 [ngModel]="lq().sortBy()" (changed)="onSort($event)" />
          </div>
          <button type="button" class="tb-order" (click)="toggleOrder()"
                  [attr.aria-label]="lq().sortOrder() === 'asc' ? 'Ascending' : 'Descending'">
            {{ lq().sortOrder() === 'asc' ? '↑' : '↓' }}
          </button>
        }
      </div>

      <!-- Module filters (projected) -->
      <div class="tb-filters">
        <ng-content />
      </div>

      <!-- Active chips -->
      @if (lq().chips().length) {
        <div class="tb-chips">
          @for (chip of lq().chips(); track chip.key) {
            <button type="button" class="tb-chip" (click)="lq().removeChip(chip.key)">
              {{ chip.label }} <span class="x" aria-hidden="true">✕</span>
            </button>
          }
          <button type="button" class="tb-clear" (click)="lq().clearAll()">Clear all</button>
        </div>
      }
    </div>
  `,
})
export class ListToolbarComponent implements OnInit {
  readonly lq = input.required<ListQueryController>();
  readonly searchPlaceholder = input<string>('Search…');
  readonly sorts = input<SortOption[]>([]);
  readonly accent = input<string>('#FF5C5C');
  // Public binding is `showPeriod`; the raw input is kept separate so the
  // `showPeriod` computed below can fold in the controller's own `hasPeriod`.
  // eslint-disable-next-line @angular-eslint/no-input-rename
  readonly showPeriodInput = input<boolean | undefined>(undefined, { alias: 'showPeriod' });

  readonly periodOptions: SelectOption[] = PERIOD_OPTIONS.map(p => ({ value: p.value, label: p.label }));
  readonly sortOptions = computed<SelectOption[]>(() => this.sorts().map(s => ({ value: s.value, label: s.label })));
  searchText = '';

  readonly showPeriod = computed(() => this.showPeriodInput() ?? this.lq().hasPeriod);
  readonly customStart = computed(() => this.lq().customStart()?.slice(0, 10) ?? '');
  readonly customEnd = computed(() => this.lq().customEnd()?.slice(0, 10) ?? '');

  ngOnInit(): void { this.searchText = this.lq().search(); }

  onPeriod(value: string): void { this.lq().setPreset(value as PeriodPreset); }

  onSort(field: string): void { const lq = this.lq(); lq.sortBy.set(field); lq.setPage(1); }

  toggleOrder(): void { const lq = this.lq(); lq.setSortOrder(lq.sortOrder() === 'asc' ? 'desc' : 'asc'); }

  onRangeStart(v: string): void {
    this.lq().setCustomRange(v ? new Date(v + 'T00:00:00').toISOString() : undefined, this.lq().customEnd());
  }
  onRangeEnd(v: string): void {
    const end = v ? new Date(v + 'T23:59:59.999').toISOString() : undefined;
    this.lq().setCustomRange(this.lq().customStart(), end);
  }
}
