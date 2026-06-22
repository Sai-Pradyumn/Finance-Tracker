import {
  Component, ElementRef, EventEmitter, HostListener,
  Input, OnChanges, Output, SimpleChanges,
} from '@angular/core';

interface Preset { label: string; start: string; end: string; }
interface DayCell { day: number | null; iso: string; }

function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildPresets(): Preset[] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  return [
    { label: 'This Month',    start: isoDate(new Date(y, m, 1)),     end: isoDate(new Date(y, m + 1, 0)) },
    { label: 'Last Month',    start: isoDate(new Date(y, m - 1, 1)), end: isoDate(new Date(y, m, 0))     },
    { label: 'Last 3 Months', start: isoDate(new Date(y, m - 2, 1)), end: isoDate(new Date(y, m + 1, 0)) },
    { label: 'This Year',     start: isoDate(new Date(y, 0, 1)),     end: isoDate(new Date(y, 11, 31))   },
  ];
}

@Component({
  selector: 'app-date-range',
  standalone: true,
  styles: [`
    :host { display: block; --dr-accent: #FF5C5C; }
    .dr-trigger {
      background: var(--color-surface);
      border: 1.5px solid color-mix(in srgb, var(--dr-accent) 18%, transparent);
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .dr-trigger:hover { border-color: color-mix(in srgb, var(--dr-accent) 35%, transparent); }
    .dr-trigger.is-open {
      border-color: var(--dr-accent);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--dr-accent) 13%, transparent);
    }
  `],
  template: `
    <div class="relative" [style.zIndex]="open ? 9999 : 'auto'" [style.--dr-accent]="accent">

      <!-- ── Trigger button ── -->
      <button
        type="button"
        (click)="toggle($event)"
        class="dr-trigger w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-sm font-medium"
        [class.is-open]="open"
        style="min-height: 44px;">

        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0"
          style="color: var(--color-text-muted);">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
          <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
          <line x1="3" y1="10" x2="21" y2="10"/>
        </svg>

        <span class="flex-1 text-left truncate"
          [style.color]="(startDate || endDate) ? 'var(--color-text-primary)' : 'var(--color-text-muted)'">
          {{ triggerLabel }}
        </span>

        @if (activePreset) {
          <span class="flex-shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold"
            [style.background]="softAccent(14)" [style.color]="accent">
            {{ activePreset }}
          </span>
        }

        @if (startDate || endDate) {
          <button type="button"
            class="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center transition-colors duration-150"
            style="color: var(--color-text-muted);"
            onmouseenter="this.style.background='rgba(220,38,38,0.1)'; this.style.color='#DC2626'"
            onmouseleave="this.style.background=''; this.style.color='var(--color-text-muted)'"
            (click)="clearRange(); $event.stopPropagation()">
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

      <!-- ── Dropdown panel ── -->
      @if (open) {
        <div class="absolute left-0 mt-1 rounded-2xl overflow-hidden"
          [style.borderColor]="softAccent(20)"
          style="top: 100%; min-width: 300px; width: 100%;
                 z-index: 9999;
                 background: var(--color-surface);
                 border-width: 1px; border-style: solid;
                 box-shadow: 0 16px 48px rgba(0,0,0,0.28), 0 4px 16px rgba(0,0,0,0.12);"
          (click)="$event.stopPropagation()">

          <!-- Preset pills -->
          <div class="flex items-center gap-1 px-3 py-2.5 overflow-x-auto no-scrollbar"
            style="border-bottom: 1px solid var(--color-border); background: var(--color-bg-secondary);">
            @for (p of presets; track p.label) {
              <button type="button"
                class="flex-shrink-0 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap"
                [style.background]="isPresetActive(p) ? accent : 'var(--color-surface)'"
                [style.color]="isPresetActive(p) ? '#fff' : 'var(--color-text-secondary)'"
                [style.border]="isPresetActive(p) ? 'none' : '1px solid var(--color-border)'"
                [style.boxShadow]="isPresetActive(p) ? '0 2px 8px ' + softAccent(28) : 'none'"
                (click)="applyPreset(p)">
                {{ p.label }}
              </button>
            }
          </div>

          <!-- Month navigation -->
          <div class="flex items-center justify-between px-4 py-3">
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
          <div class="grid grid-cols-7 px-3 pb-1">
            @for (d of dayLabels; track d) {
              <div class="h-7 flex items-center justify-center"
                style="font-size: 0.625rem; font-weight: 800; color: var(--color-text-muted);
                       text-transform: uppercase; letter-spacing: 0.05em;">
                {{ d }}
              </div>
            }
          </div>

          <!-- Day grid -->
          <div class="grid grid-cols-7 px-3 pb-3">
            @for (cell of days; track cell.iso || $index) {
              @if (cell.day === null) {
                <div class="h-9"></div>
              } @else {
                <div class="relative h-9 flex items-center justify-center"
                  [style.background]="rangeBandBg(cell)"
                  [style.borderRadius]="rangeBandRadius(cell)">
                  <button type="button"
                    class="absolute inset-0 m-auto w-8 h-8 rounded-full flex items-center justify-center
                           text-sm transition-all duration-100"
                    style="z-index: 1;"
                    [style.background]="dayCircleBg(cell)"
                    [style.color]="dayCircleColor(cell)"
                    [style.fontWeight]="isToday(cell.iso) ? '800' : '500'"
                    [style.boxShadow]="isEdge(cell.iso) ? '0 2px 8px ' + softAccent(35) : 'none'"
                    (click)="selectDay(cell)"
                    (mouseenter)="hoverDate = cell.iso"
                    (mouseleave)="hoverDate = ''">
                    {{ cell.day }}
                  </button>
                  @if (isToday(cell.iso) && !isEdge(cell.iso)) {
                    <span class="absolute rounded-full pointer-events-none"
                      [style.background]="accent"
                      style="width: 4px; height: 4px; bottom: 4px;
                             left: 50%; transform: translateX(-50%); z-index: 2;">
                    </span>
                  }
                </div>
              }
            }
          </div>

          <!-- Selection hint -->
          <div class="px-4 pb-3 text-center" style="min-height: 28px;">
            @if (startDate && !endDate) {
              <span style="font-size: 0.6875rem; color: var(--color-text-muted);">Click a second date to set the end</span>
            } @else if (startDate && endDate) {
              <span style="font-size: 0.6875rem; color: var(--color-text-muted);">{{ startDate }} → {{ endDate }}</span>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class DateRangeComponent implements OnChanges {
  @Input() startDate = '';
  @Input() endDate   = '';
  @Input() accent    = '#FF5C5C';

  @Output() startDateChange = new EventEmitter<string>();
  @Output() endDateChange   = new EventEmitter<string>();
  @Output() changed         = new EventEmitter<void>();

  open      = false;
  hoverDate = '';
  viewYear  = new Date().getFullYear();
  viewMonth = new Date().getMonth();

  readonly presets   = buildPresets();
  readonly dayLabels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  readonly todayIso  = isoDate(new Date());

  constructor(private readonly el: ElementRef) {}

  @HostListener('document:click', ['$event'])
  onDocumentClick(e: MouseEvent): void {
    if (!this.el.nativeElement.contains(e.target as Node)) {
      this.open = false;
    }
  }

  ngOnChanges(_: SimpleChanges): void {
    if (this.startDate) {
      const d = new Date(this.startDate + 'T00:00:00');
      if (!isNaN(d.getTime())) {
        this.viewYear  = d.getFullYear();
        this.viewMonth = d.getMonth();
      }
    }
  }

  toggle(e: MouseEvent): void {
    e.stopPropagation();
    this.open = !this.open;
  }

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

  selectDay(cell: DayCell): void {
    if (!cell.iso) return;
    if (!this.startDate || (this.startDate && this.endDate)) {
      this.startDateChange.emit(cell.iso);
      this.endDateChange.emit('');
      this.changed.emit();
    } else {
      const [s, e] = cell.iso < this.startDate
        ? [cell.iso, this.startDate]
        : [this.startDate, cell.iso];
      this.startDateChange.emit(s);
      this.endDateChange.emit(e);
      this.changed.emit();
      this.open = false;
      this.hoverDate = '';
    }
  }

  private get effStart(): string {
    if (!this.startDate) return '';
    if (!this.endDate && this.hoverDate && this.hoverDate < this.startDate) return this.hoverDate;
    return this.startDate;
  }

  private get effEnd(): string {
    if (this.endDate) return this.endDate;
    if (this.startDate && this.hoverDate) {
      return this.hoverDate >= this.startDate ? this.hoverDate : this.startDate;
    }
    return this.startDate;
  }

  isToday(iso: string): boolean { return iso === this.todayIso; }
  isEdge(iso: string): boolean  { return iso === this.startDate || iso === this.endDate; }

  private inRange(iso: string): boolean {
    const s = this.effStart, e = this.effEnd;
    return !!(s && e && s !== e && iso >= s && iso <= e);
  }

  rangeBandBg(cell: DayCell): string {
    if (!cell.iso || !this.inRange(cell.iso)) return 'transparent';
    return this.softAccent(10);
  }

  rangeBandRadius(cell: DayCell): string {
    if (!cell.iso || !this.inRange(cell.iso)) return '0';
    const s = this.effStart, e = this.effEnd;
    if (cell.iso === s && cell.iso === e) return '50%';
    if (cell.iso === s) return '50% 0 0 50%';
    if (cell.iso === e) return '0 50% 50% 0';
    return '0';
  }

  dayCircleBg(cell: DayCell): string {
    if (cell.iso === this.startDate || cell.iso === this.endDate) return this.accent;
    if (cell.iso === this.hoverDate && !this.endDate && this.startDate) return this.softAccent(18);
    return 'transparent';
  }

  /** accent at the given opacity %, theme-safe via color-mix */
  softAccent(pct: number): string {
    return `color-mix(in srgb, ${this.accent} ${pct}%, transparent)`;
  }

  dayCircleColor(cell: DayCell): string {
    if (cell.iso === this.startDate || cell.iso === this.endDate) return '#fff';
    return 'var(--color-text-primary)';
  }

  get triggerLabel(): string {
    if (!this.startDate && !this.endDate) return 'Select date range';
    const fmt = (iso: string) => {
      const d = new Date(iso + 'T00:00:00');
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };
    if (this.startDate && this.endDate) {
      const s = new Date(this.startDate + 'T00:00:00');
      const e = new Date(this.endDate   + 'T00:00:00');
      if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
        return `${fmt(this.startDate)} – ${e.getDate()}`;
      }
      return `${fmt(this.startDate)} – ${fmt(this.endDate)}`;
    }
    if (this.startDate) return `From ${fmt(this.startDate)}`;
    return `Until ${fmt(this.endDate)}`;
  }

  get activePreset(): string {
    return this.presets.find(p => this.isPresetActive(p))?.label ?? '';
  }

  isPresetActive(p: Preset): boolean {
    return this.startDate === p.start && this.endDate === p.end;
  }

  applyPreset(p: Preset): void {
    this.startDateChange.emit(p.start);
    this.endDateChange.emit(p.end);
    this.changed.emit();
    this.open = false;
  }

  clearRange(): void {
    this.startDateChange.emit('');
    this.endDateChange.emit('');
    this.changed.emit();
  }
}
