import { Component, ElementRef, EventEmitter, forwardRef, HostListener, inject, Input, Output } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface SelectOption {
  value: string;
  label: string;
  icon?: string;
}

@Component({
  selector: 'app-select-dropdown',
  standalone: true,
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => SelectDropdownComponent),
    multi: true,
  }],
  styles: [`
    :host { display: block; --sel-accent: #FF5C5C; }
    .select-trigger {
      display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
      width: 100%; text-align: left; cursor: pointer; user-select: none;
      padding: 0.6875rem 1rem;
      border-radius: 0.875rem;
      border: 1.5px solid color-mix(in srgb, var(--sel-accent) 18%, transparent);
      background: var(--color-surface);
      color: var(--color-text-primary);
      font-size: 0.9375rem; font-family: inherit;
      outline: none; appearance: none; -webkit-appearance: none;
      transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease, transform 0.15s ease;
    }
    .select-trigger:hover { border-color: color-mix(in srgb, var(--sel-accent) 36%, transparent); }
    .select-trigger.open {
      border-color: var(--sel-accent);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--sel-accent) 14%, transparent), 0 4px 20px color-mix(in srgb, var(--sel-accent) 8%, transparent);
    }
    .opt {
      width: 100%; display: flex; align-items: center; gap: 0.75rem;
      padding: 0.5625rem 0.875rem; font-size: 0.875rem; text-align: left;
      position: relative; border: none; cursor: pointer; background: transparent;
      color: var(--color-text-secondary); font-weight: 500;
      transition: background 0.15s ease, color 0.15s ease, padding-left 0.15s ease;
    }
    .opt:hover { background: linear-gradient(90deg, color-mix(in srgb, var(--sel-accent) 7%, transparent), transparent); color: var(--color-text-primary); padding-left: 1.05rem; }
    .opt.active { background: color-mix(in srgb, var(--sel-accent) 8%, transparent); color: var(--sel-accent); }
    .opt.active:hover { background: color-mix(in srgb, var(--sel-accent) 13%, transparent); }
    .opt-bar { position: absolute; left: 0; top: 20%; bottom: 20%; width: 3px; border-radius: 0 3px 3px 0; background: var(--sel-accent); }
    @keyframes selectPanelIn { from { opacity: 0; transform: scaleY(0.88) translateY(-8px); } to { opacity: 1; transform: scaleY(1) translateY(0); } }
  `],
  template: `
    <div class="relative" style="position: relative;" [style.--sel-accent]="accent">
      <button type="button" class="select-trigger" [class.open]="isOpen" (click)="toggle()">
        <span class="flex items-center gap-2 truncate flex-1 min-w-0"
              [style.color]="value ? 'var(--color-text-primary)' : 'var(--color-text-muted)'">
          @if (selectedOpt?.icon) { <span class="flex-shrink-0" style="font-size: 1rem; line-height: 1;">{{ selectedOpt!.icon }}</span> }
          <span class="truncate" style="font-size: 0.875rem; font-weight: 600;">{{ selectedOpt?.label ?? placeholder }}</span>
        </span>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
             stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0"
             style="transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), color 0.2s ease;"
             [style.transform]="isOpen ? 'rotate(180deg)' : 'rotate(0deg)'"
             [style.color]="isOpen ? 'var(--sel-accent)' : 'var(--color-text-muted)'">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      @if (isOpen) {
        <div [style.--sel-accent]="accent" style="
            position: absolute; left: 0; right: 0; top: calc(100% + 0.5rem); z-index: 9999;
            border-radius: 1rem; border: 1px solid color-mix(in srgb, var(--sel-accent) 20%, transparent);
            background: var(--color-surface); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
            box-shadow: 0 4px 6px rgba(0,0,0,0.06), 0 12px 40px rgba(0,0,0,0.18);
            overflow: hidden; transform-origin: top center; animation: selectPanelIn 0.2s cubic-bezier(0.34,1.56,0.64,1);">
          <div class="scrollbar-thin py-1.5" style="max-height: 15rem; overflow-y: auto;">
            @if (allowEmpty) {
              <button type="button" class="opt" [class.active]="!value" (click)="pick('')">
                @if (!value) { <span class="opt-bar"></span> }
                <span class="flex-shrink-0" style="width: 1rem; display: flex; align-items: center; justify-content: center;">
                  @if (!value) {
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--sel-accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="animation: scaleIn 0.15s ease;"><polyline points="20 6 9 17 4 12"/></svg>
                  }
                </span>
                <span>{{ placeholder }}</span>
              </button>
            }
            @for (opt of options; track opt.value) {
              <button type="button" class="opt" [class.active]="value === opt.value" (click)="pick(opt.value)">
                @if (value === opt.value) { <span class="opt-bar"></span> }
                <span class="flex-shrink-0" style="width: 1rem; display: flex; align-items: center; justify-content: center;">
                  @if (value === opt.value) {
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--sel-accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="animation: scaleIn 0.15s ease;"><polyline points="20 6 9 17 4 12"/></svg>
                  }
                </span>
                @if (opt.icon) { <span class="flex-shrink-0" style="font-size: 1rem; line-height: 1;">{{ opt.icon }}</span> }
                <span>{{ opt.label }}</span>
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class SelectDropdownComponent implements ControlValueAccessor {
  private readonly el = inject(ElementRef);

  @Input() options: SelectOption[] = [];
  @Input() placeholder = 'All';
  /** theme accent color (matches the host module's identity) */
  @Input() accent = '#FF5C5C';
  /** show the leading "placeholder/All" option (set false for required selects) */
  @Input() allowEmpty = true;
  @Output() changed = new EventEmitter<string>();

  value = '';
  isOpen = false;

  private onChange = (_: string) => {};
  onTouched = () => {};

  get selectedOpt(): SelectOption | undefined {
    return this.options.find(o => o.value === this.value);
  }

  @HostListener('document:click', ['$event.target'])
  onDocClick(target: HTMLElement): void {
    if (!this.el.nativeElement.contains(target)) this.isOpen = false;
  }

  @HostListener('keydown.escape')
  onEscape(): void { this.isOpen = false; }

  writeValue(val: string): void { this.value = val ?? ''; }
  registerOnChange(fn: (_: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }

  toggle(): void { this.isOpen = !this.isOpen; if (this.isOpen) this.onTouched(); }

  pick(val: string): void {
    this.value = val;
    this.onChange(val);
    this.onTouched();
    this.changed.emit(val);
    this.isOpen = false;
  }
}
