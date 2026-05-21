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
    .select-trigger {
      display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
      width: 100%; text-align: left; cursor: pointer; user-select: none;
      padding: 0.6875rem 1rem;
      border-radius: 0.875rem;
      border: 1.5px solid rgba(255, 80, 80, 0.18);
      background: var(--color-surface);
      color: var(--color-text-primary);
      font-size: 0.9375rem; font-family: inherit;
      outline: none;
      appearance: none;
      -webkit-appearance: none;
      transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
    }
    .select-trigger:hover {
      border-color: rgba(255, 80, 80, 0.32);
    }
    .select-trigger.open {
      border-color: #FF5C5C;
      background: var(--color-surface);
      box-shadow: 0 0 0 3px rgba(255, 92, 92, 0.12), 0 4px 20px rgba(255, 92, 92, 0.06);
    }
    @keyframes selectPanelIn {
      from { opacity: 0; transform: scaleY(0.88) translateY(-8px); }
      to   { opacity: 1; transform: scaleY(1) translateY(0); }
    }
  `],
  template: `
    <!-- No isolation:isolate here — that creates a stacking context that traps child z-indexes -->
    <div class="relative" style="position: relative;">

      <!-- Trigger button -->
      <button
        type="button"
        class="select-trigger"
        [class.open]="isOpen"
        (click)="toggle()"
      >
        <!-- Selected label / placeholder -->
        <span
          class="flex items-center gap-2 truncate flex-1 min-w-0"
          [style.color]="value ? 'var(--color-text-primary)' : 'var(--color-text-muted)'"
        >
          @if (selectedOpt?.icon) {
            <span class="flex-shrink-0" style="font-size: 1rem; line-height: 1;">{{ selectedOpt!.icon }}</span>
          }
          <span class="truncate" style="font-size: 0.875rem; font-weight: 500;">{{ selectedOpt?.label ?? placeholder }}</span>
        </span>

        <!-- Chevron with smooth rotation -->
        <svg
          width="11" height="11" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="2.5"
          stroke-linecap="round" stroke-linejoin="round"
          class="flex-shrink-0"
          style="transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), color 0.2s ease;"
          [style.transform]="isOpen ? 'rotate(180deg)' : 'rotate(0deg)'"
          [style.color]="isOpen ? '#FF5C5C' : 'var(--color-text-muted)'"
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      <!-- Dropdown panel — z-index:9999 ensures it clears all sibling stacking contexts -->
      @if (isOpen) {
        <div
          style="
            position: absolute;
            left: 0; right: 0;
            top: calc(100% + 0.5rem);
            z-index: 9999;
            border-radius: 1rem;
            border: 1px solid rgba(255, 80, 80, 0.2);
            background: var(--color-surface);
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            box-shadow: 0 4px 6px rgba(0,0,0,0.06), 0 12px 40px rgba(0,0,0,0.18), 0 0 0 1px rgba(255,92,92,0.05);
            overflow: hidden;
            transform-origin: top center;
            animation: selectPanelIn 0.2s cubic-bezier(0.34,1.56,0.64,1);
          "
        >
          <div class="scrollbar-thin py-1.5" style="max-height: 15rem; overflow-y: auto;">

            <!-- Placeholder / "All" option -->
            <button
              type="button"
              class="w-full flex items-center gap-3 transition-all duration-150"
              style="
                padding: 0.5625rem 0.875rem;
                font-size: 0.875rem; text-align: left;
                position: relative; border: none; cursor: pointer;
                background: transparent;
              "
              [style.background]="!value ? 'rgba(255,92,92,0.07)' : 'transparent'"
              [style.color]="!value ? '#FF5C5C' : 'var(--color-text-secondary)'"
              onmouseenter="this.style.background=this.dataset['active']==='1' ? 'rgba(255,92,92,0.1)' : 'linear-gradient(90deg, rgba(255,92,92,0.05), transparent)'; this.style.color=this.dataset['active']==='1' ? '#FF5C5C' : 'var(--color-text-primary)'"
              onmouseleave="this.style.background=this.dataset['active']==='1' ? 'rgba(255,92,92,0.07)' : 'transparent'; this.style.color=this.dataset['active']==='1' ? '#FF5C5C' : 'var(--color-text-secondary)'"
              [attr.data-active]="!value ? '1' : '0'"
              (click)="pick('')"
            >
              @if (!value) {
                <span style="position: absolute; left: 0; top: 20%; bottom: 20%; width: 3px; border-radius: 0 3px 3px 0; background: #FF5C5C;"></span>
              }
              <span class="flex-shrink-0" style="width: 1rem; display: flex; align-items: center; justify-content: center;">
                @if (!value) {
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FF5C5C" stroke-width="3"
                    stroke-linecap="round" stroke-linejoin="round" style="animation: scaleIn 0.15s ease;">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                }
              </span>
              <span style="font-weight: 500;">{{ placeholder }}</span>
            </button>

            @for (opt of options; track opt.value) {
              <button
                type="button"
                class="w-full flex items-center gap-3 transition-all duration-150"
                style="
                  padding: 0.5625rem 0.875rem;
                  font-size: 0.875rem; text-align: left;
                  position: relative; border: none; cursor: pointer;
                  background: transparent;
                "
                [style.background]="value === opt.value ? 'rgba(255,92,92,0.07)' : 'transparent'"
                [style.color]="value === opt.value ? '#FF5C5C' : 'var(--color-text-secondary)'"
                onmouseenter="this.style.background=this.dataset['active']==='1' ? 'rgba(255,92,92,0.1)' : 'linear-gradient(90deg, rgba(255,92,92,0.05), transparent)'; this.style.color=this.dataset['active']==='1' ? '#FF5C5C' : 'var(--color-text-primary)'"
                onmouseleave="this.style.background=this.dataset['active']==='1' ? 'rgba(255,92,92,0.07)' : 'transparent'; this.style.color=this.dataset['active']==='1' ? '#FF5C5C' : 'var(--color-text-secondary)'"
                [attr.data-active]="value === opt.value ? '1' : '0'"
                (click)="pick(opt.value)"
              >
                @if (value === opt.value) {
                  <span style="position: absolute; left: 0; top: 20%; bottom: 20%; width: 3px; border-radius: 0 3px 3px 0; background: #FF5C5C;"></span>
                }
                <span class="flex-shrink-0" style="width: 1rem; display: flex; align-items: center; justify-content: center;">
                  @if (value === opt.value) {
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FF5C5C" stroke-width="3"
                      stroke-linecap="round" stroke-linejoin="round" style="animation: scaleIn 0.15s ease;">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  }
                </span>
                @if (opt.icon) {
                  <span class="flex-shrink-0" style="font-size: 1rem; line-height: 1;">{{ opt.icon }}</span>
                }
                <span style="font-weight: 500;">{{ opt.label }}</span>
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
    if (!this.el.nativeElement.contains(target)) {
      this.isOpen = false;
    }
  }

  @HostListener('keydown.escape')
  onEscape(): void {
    this.isOpen = false;
  }

  writeValue(val: string): void {
    this.value = val ?? '';
  }

  registerOnChange(fn: (_: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  toggle(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen) this.onTouched();
  }

  pick(val: string): void {
    this.value = val;
    this.onChange(val);
    this.onTouched();
    this.changed.emit(val);
    this.isOpen = false;
  }
}
