import { Component, EventEmitter, forwardRef, Input, OnDestroy, Output, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Component({
  selector: 'app-search-input',
  standalone: true,
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => SearchInputComponent),
    multi: true,
  }],
  styles: [`
    :host { display: block; --si-accent: #FF5C5C; }
    .search-field {
      position: relative; z-index: 1;
      width: 100%;
      padding: 0.6875rem 1rem 0.6875rem 2.625rem;
      border-radius: 0.875rem;
      border: 1.5px solid color-mix(in srgb, var(--si-accent) 18%, transparent);
      background: var(--color-surface);
      color: var(--color-text-primary);
      font-size: 0.9375rem;
      font-family: inherit;
      outline: none;
      appearance: none;
      -webkit-appearance: none;
      transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
    }
    .search-field:hover:not(:focus) {
      border-color: color-mix(in srgb, var(--si-accent) 34%, transparent);
    }
    .search-field:focus {
      border-color: var(--si-accent);
      background: var(--color-surface);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--si-accent) 13%, transparent), 0 4px 20px color-mix(in srgb, var(--si-accent) 9%, transparent);
    }
  `],
  template: `
    <div class="relative" style="position: relative;" [style.--si-accent]="accent">

      <!-- Ambient glow backdrop — appears on focus -->
      @if (isFocused()) {
        <div
          class="absolute inset-0 rounded-2xl pointer-events-none"
          style="z-index: 0; animation: fadeIn 0.2s ease;"
          [style.background]="'radial-gradient(ellipse 80% 60% at 50% 100%, color-mix(in srgb, ' + accent + ' 8%, transparent) 0%, transparent 70%)'"
        ></div>
      }

      <!-- Search icon -->
      <div
        class="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-all duration-300"
        style="z-index: 2;"
        [style.color]="isFocused() ? accent : 'var(--color-text-muted)'"
        [style.filter]="isFocused() ? 'drop-shadow(0 0 6px color-mix(in srgb, ' + accent + ' 50%, transparent))' : 'none'"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
      </div>

      <!-- Input -->
      <input
        type="text"
        class="search-field"
        [placeholder]="placeholder"
        [value]="value"
        [class.pr-10]="value"
        (input)="onInput($event)"
        (focus)="isFocused.set(true)"
        (blur)="isFocused.set(false); onTouched()"
      />

      <!-- Clear button — animated scale in -->
      @if (value) {
        <button
          type="button"
          aria-label="Clear search"
          (click)="clear()"
          style="
            position: absolute; right: 0.625rem; top: 50%; z-index: 2;
            transform: translateY(-50%) scale(1);
            width: 1.5rem; height: 1.5rem;
            border-radius: 50%;
            display: flex; align-items: center; justify-content: center;
            border: none; cursor: pointer;
            background: var(--color-border-strong);
            color: var(--color-text-secondary);
            transition: background 0.15s ease, color 0.15s ease, transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
            animation: scaleIn 0.2s cubic-bezier(0.34,1.56,0.64,1);
          "
          onmouseenter="this.style.background='rgba(255,92,92,0.15)'; this.style.color='#FF5C5C'; this.style.transform='translateY(-50%) scale(1.15)'"
          onmouseleave="this.style.background='var(--color-border-strong)'; this.style.color='var(--color-text-secondary)'; this.style.transform='translateY(-50%) scale(1)'"
        >
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      }
    </div>
  `,
})
export class SearchInputComponent implements ControlValueAccessor, OnDestroy {
  @Input() placeholder = 'Search…';
  @Input() debounceMs = 400;
  @Input() accent = '#FF5C5C';
  @Output() readonly searched = new EventEmitter<string>();

  readonly isFocused = signal(false);

  value = '';
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private onChange = (_: string) => {};
  onTouched = () => {};

  writeValue(val: string): void {
    this.value = val ?? '';
  }

  registerOnChange(fn: (_: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  onInput(e: Event): void {
    const v = (e.target as HTMLInputElement).value;
    this.value = v;
    this.onChange(v);
    if (this.timeout) clearTimeout(this.timeout);
    this.timeout = setTimeout(() => this.searched.emit(v), this.debounceMs);
  }

  clear(): void {
    this.value = '';
    this.onChange('');
    if (this.timeout) clearTimeout(this.timeout);
    this.searched.emit('');
  }

  ngOnDestroy(): void {
    if (this.timeout) clearTimeout(this.timeout);
  }
}
