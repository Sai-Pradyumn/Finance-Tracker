import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SelectDropdownComponent, SelectOption } from '../select-dropdown/select-dropdown.component';

const MONTHS: SelectOption[] = [
  { value: '1',  label: 'January' },
  { value: '2',  label: 'February' },
  { value: '3',  label: 'March' },
  { value: '4',  label: 'April' },
  { value: '5',  label: 'May' },
  { value: '6',  label: 'June' },
  { value: '7',  label: 'July' },
  { value: '8',  label: 'August' },
  { value: '9',  label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

function buildYears(): SelectOption[] {
  const current = new Date().getFullYear();
  const years: SelectOption[] = [];
  for (let y = current + 1; y >= current - 4; y--) {
    years.push({ value: String(y), label: String(y) });
  }
  return years;
}

@Component({
  selector: 'app-month-year-picker',
  standalone: true,
  imports: [FormsModule, SelectDropdownComponent],
  template: `
    <div class="card p-4 flex items-center gap-3 flex-wrap">

      <!-- Label slot -->
      @if (label) {
        <span style="font-size: 0.8125rem; font-weight: 600; color: var(--color-text-muted); flex-shrink: 0;">
          {{ label }}
        </span>
      }

      <!-- Month dropdown -->
      <div style="width: 10.5rem; flex-shrink: 0;">
        <app-select-dropdown
          [(ngModel)]="monthStr"
          (changed)="onMonthChange($event)"
          [options]="monthOptions"
          placeholder="Month"
        />
      </div>

      <!-- Year dropdown -->
      <div style="width: 6.5rem; flex-shrink: 0;">
        <app-select-dropdown
          [(ngModel)]="yearStr"
          (changed)="onYearChange($event)"
          [options]="yearOptions"
          placeholder="Year"
        />
      </div>

      <!-- Extra content via ng-content -->
      <ng-content />
    </div>
  `,
})
export class MonthYearPickerComponent implements OnChanges {
  @Input() month = new Date().getMonth() + 1;
  @Input() year  = new Date().getFullYear();
  @Input() label = 'Viewing:';

  @Output() monthChange = new EventEmitter<number>();
  @Output() yearChange  = new EventEmitter<number>();
  @Output() changed     = new EventEmitter<void>();

  readonly monthOptions = MONTHS;
  readonly yearOptions  = buildYears();

  monthStr = String(this.month);
  yearStr  = String(this.year);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['month']) this.monthStr = String(this.month);
    if (changes['year'])  this.yearStr  = String(this.year);
  }

  onMonthChange(val: string): void {
    const n = Number(val);
    this.monthChange.emit(n);
    this.changed.emit();
  }

  onYearChange(val: string): void {
    const n = Number(val);
    this.yearChange.emit(n);
    this.changed.emit();
  }
}
