import {
  Component, ElementRef, forwardRef, HostListener, Input,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

interface DayCell { day: number | null; iso: string; }

function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

@Component({
  selector: 'app-date-picker',
  standalone: true,
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => DatePickerComponent),
    multi: true,
  }],
  styles: [`
    .dp-trigger {
      background: var(--color-surface);
      border: 1.5px solid rgba(255,80,80,0.18);
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .dp-trigger:hover { border-color: rgba(255,80,80,0.35); }
    .dp-trigger.is-open {
      border-color: #FF5C5C;
      box-shadow: 0 0 0 3px rgba(255,92,92,0.12);
    }
    .dp-trigger.is-invalid { border-color: #DC2626; }
  `],
  template: `
    <div class="relative" [style.zIndex]="open ? 9999 : 'auto'">

      <!-- ── Trigger button ── -->
      <button
        type="button"
        (click)="toggle($event)"
        class="dp-trigger w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-sm font-medium"
        [class.is-open]="open"
        [class.is-invalid]="invalid"
        style="text-align: left; min-height: 44px;">

        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0"
          style="color: var(--color-text-muted);">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
          <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
          <line x1="3" y1="10" x2="21" y2="10"/>
        </svg>

        <span class="flex-1 text-left"
          [style.color]="value ? 'var(--color-text-primary)' : 'var(--color-text-muted)'">
          {{ value ? formatDisplay(value) : placeholder }}
        </span>

        @if (value) {
          <button type="button"
            class="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center transition-colors duration-150"
            style="color: var(--color-text-muted);"
            onmouseenter="this.style.background='rgba(220,38,38,0.1)'; this.style.color='#DC2626'"
            onmouseleave="this.style.background=''; this.style.color='var(--color-text-muted)'"
            (click)="clearValue(); $event.stopPropagation()">
            <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
              stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        } @else {
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
            stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0 transition-transform duration-150"
            style="color: var(--color-text-muted);"
            [style.transform]="open ? 'rotate(180deg)' : 'rotate(0deg)'">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        }
      </button>

      <!-- ── Calendar panel ── -->
      @if (open) {
        <div class="absolute left-0 mt-1 rounded-2xl overflow-hidden"
          style="top: 100%; min-width: 280px; width: 100%;
                 z-index: 9999;
                 background: var(--color-surface);
                 border: 1px solid rgba(255,80,80,0.2);
                 box-shadow: 0 16px 48px rgba(0,0,0,0.28), 0 4px 16px rgba(0,0,0,0.12);"
          (click)="$event.stopPropagation()">

          <!-- Month navigation -->
          <div class="flex items-center justify-between px-4 py-3"
            style="border-bottom: 1px solid var(--color-border);">
            <button type="button" (click)="prevMonth()"
              class="w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-150"
              style="color: var(--color-text-secondary);"
              onmouseenter="this.style.background='var(--color-bg-secondary)'"
              onmouseleave="this.style.background=''">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
                stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <span style="font-size: 0.875rem; font-weight: 700; color: var(--color-text-primary);">{{ monthLabel }}</span>
            <button type="button" (click)="nextMonth()"
              class="w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-150"
              style="color: var(--color-text-secondary);"
              onmouseenter="this.style.background='var(--color-bg-secondary)'"
              onmouseleave="this.style.background=''">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
                stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>

          <!-- Day-of-week headers -->
          <div class="grid grid-cols-7 px-3 pt-2 pb-1">
            @for (d of dayLabels; track d) {
              <div class="h-7 flex items-center justify-center"
                style="font-size: 0.625rem; font-weight: 800; color: var(--color-text-muted);
                       text-transform: uppercase; letter-spacing: 0.05em;">
                {{ d }}
              </div>
            }
          </div>

          <!-- Day grid -->
          <div class="grid grid-cols-7 px-3 pb-2">
            @for (cell of days; track cell.iso || $index) {
              @if (cell.day === null) {
                <div class="h-9"></div>
              } @else {
                <div class="h-9 flex items-center justify-center">
                  <button type="button"
                    class="relative w-8 h-8 rounded-full flex items-center justify-center text-sm transition-all duration-100"
                    [style.background]="cell.iso === value ? '#FF5C5C' : 'transparent'"
                    [style.color]="cell.iso === value ? '#fff' : 'var(--color-text-primary)'"
                    [style.fontWeight]="cell.iso === todayIso ? '800' : '500'"
                    [style.boxShadow]="cell.iso === value ? '0 2px 8px rgba(255,92,92,0.35)' : 'none'"
                    (click)="selectDay(cell.iso)">
                    {{ cell.day }}
                    @if (cell.iso === todayIso && cell.iso !== value) {
                      <span class="absolute rounded-full pointer-events-none"
                        style="width: 3px; height: 3px; background: #FF5C5C; bottom: 3px; left: 50%; transform: translateX(-50%);">
                      </span>
                    }
                  </button>
                </div>
              }
            }
          </div>

          <!-- Footer -->
          <div class="flex items-center justify-between px-4 py-2.5"
            style="border-top: 1px solid var(--color-border); background: var(--color-bg-secondary);">
            <button type="button" (click)="clearValue()"
              class="text-xs font-semibold transition-opacity duration-150"
              style="color: var(--color-text-muted);"
              onmouseenter="this.style.opacity='0.65'"
              onmouseleave="this.style.opacity='1'">
              Clear
            </button>
            <button type="button" (click)="selectToday()"
              class="text-xs font-semibold transition-opacity duration-150"
              style="color: #FF5C5C;"
              onmouseenter="this.style.opacity='0.7'"
              onmouseleave="this.style.opacity='1'">
              Today
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class DatePickerComponent implements ControlValueAccessor {
  @Input() placeholder = 'Select a date…';
  @Input() invalid = false;

  value     = '';
  open      = false;
  viewYear  = new Date().getFullYear();
  viewMonth = new Date().getMonth();

  readonly todayIso  = isoDate(new Date());
  readonly dayLabels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  private onChange  = (_: string) => {};
  private onTouched = () => {};

  constructor(private readonly el: ElementRef) {}

  @HostListener('document:click', ['$event'])
  onDocumentClick(e: MouseEvent): void {
    if (!this.el.nativeElement.contains(e.target as Node)) {
      if (this.open) this.onTouched();
      this.open = false;
    }
  }

  // ── ControlValueAccessor ──────────────────────────────────

  writeValue(val: string): void {
    this.value = val ?? '';
    if (val) {
      const d = new Date(val + 'T00:00:00');
      if (!isNaN(d.getTime())) {
        this.viewYear  = d.getFullYear();
        this.viewMonth = d.getMonth();
      }
    }
  }

  registerOnChange(fn: (_: string) => void): void { this.onChange  = fn; }
  registerOnTouched(fn: () => void): void         { this.onTouched = fn; }

  // ── Toggle ────────────────────────────────────────────────

  toggle(e: MouseEvent): void {
    e.stopPropagation();
    this.open = !this.open;
    if (this.open && this.value) {
      const d = new Date(this.value + 'T00:00:00');
      if (!isNaN(d.getTime())) {
        this.viewYear  = d.getFullYear();
        this.viewMonth = d.getMonth();
      }
    }
  }

  // ── Navigation ────────────────────────────────────────────

  get monthLabel(): string {
    return new Date(this.viewYear, this.viewMonth, 1)
      .toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  prevMonth(): void {
    if (this.viewMonth === 0) { this.viewMonth = 11; this.viewYear--; }
    else this.viewMonth--;
  }

  nextMonth(): void {
    if (this.viewMonth === 11) { this.viewMonth = 0; this.viewYear++; }
    else this.viewMonth++;
  }

  // ── Day grid ──────────────────────────────────────────────

  get days(): DayCell[] {
    const firstDow    = new Date(this.viewYear, this.viewMonth, 1).getDay();
    const daysInMonth = new Date(this.viewYear, this.viewMonth + 1, 0).getDate();
    const cells: DayCell[] = [];
    for (let i = 0; i < firstDow; i++) cells.push({ day: null, iso: '' });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: isoDate(new Date(this.viewYear, this.viewMonth, d)) });
    }
    return cells;
  }

  selectDay(iso: string): void {
    this.value = iso;
    this.onChange(iso);
    this.onTouched();
    this.open = false;
  }

  selectToday(): void {
    const today = isoDate(new Date());
    const now   = new Date();
    this.viewYear  = now.getFullYear();
    this.viewMonth = now.getMonth();
    this.value = today;
    this.onChange(today);
    this.onTouched();
    this.open = false;
  }

  clearValue(): void {
    this.value = '';
    this.onChange('');
    this.onTouched();
    this.open = false;
  }

  formatDisplay(iso: string): string {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  }
}
