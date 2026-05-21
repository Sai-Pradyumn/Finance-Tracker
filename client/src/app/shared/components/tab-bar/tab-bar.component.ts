import { Component, input, output } from '@angular/core';
import { NgClass } from '@angular/common';

export interface TabItem {
  id: string;
  label: string;
  icon?: string;
  count?: number;
}

@Component({
  selector: 'app-tab-bar',
  standalone: true,
  imports: [NgClass],
  styles: [`
    :host { display: block; }
    .tab-bar-glass {
      background: rgba(255,255,255,0.06);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 2rem;
      padding: 0.25rem;
      gap: 0.25rem;
    }
    :host-context(.dark) .tab-bar-glass {
      background: rgba(255,255,255,0.04);
      border-color: rgba(255,255,255,0.07);
    }
    .tab-bar-underline {
      gap: 0;
      border-bottom: 1px solid var(--color-border);
    }
    .tab-underline-item {
      padding: 0.625rem 1rem;
      font-size: 0.8125rem; font-weight: 600;
      color: var(--color-text-muted);
      border-bottom: 2px solid transparent;
      margin-bottom: -1px;
      transition: color 0.15s, border-color 0.15s;
      background: transparent;
      border-top: none; border-left: none; border-right: none;
      cursor: pointer;
    }
    .tab-underline-item:hover { color: var(--color-text-primary); }
    .tab-underline-active { color: #FF5C5C !important; border-bottom-color: #FF5C5C !important; }
    :host-context(.dark) .tab-underline-active { color: #FF7070 !important; border-bottom-color: #FF7070 !important; }
  `],
  template: `
    <div
      [class.ft-tabs]="variant() !== 'underline'"
      [class.ft-h-scroll]="true"
      [class.tab-bar-glass]="variant() === 'glass'"
      [class.tab-bar-underline]="variant() === 'underline'"
      style="display:flex; align-items:center; overflow-x:auto; -ms-overflow-style:none; scrollbar-width:none;"
    >
      @for (tab of tabs(); track tab.id) {
        <button
          type="button"
          [class.ft-tab]="variant() !== 'underline'"
          [class.ft-tab-active]="activeTab() === tab.id && variant() !== 'underline'"
          [class.tab-underline-item]="variant() === 'underline'"
          [class.tab-underline-active]="activeTab() === tab.id && variant() === 'underline'"
          [style.backdrop-filter]="variant() === 'glass' && activeTab() === tab.id ? 'blur(12px)' : ''"
          (click)="tabChange.emit(tab.id)"
          style="display:inline-flex; align-items:center; gap:0.375rem; border:none; background:transparent; cursor:pointer; white-space:nowrap; font-family:inherit;"
        >
          @if (tab.icon) {
            <span style="font-size:0.875rem; line-height:1;">{{ tab.icon }}</span>
          }
          <span>{{ tab.label }}</span>
          @if (tab.count !== undefined && tab.count !== null) {
            <span style="
              display:inline-flex; align-items:center; justify-content:center;
              min-width:1.25rem; height:1.25rem;
              border-radius:999px;
              background: var(--color-surface-raised);
              font-size:0.625rem; font-weight:700;
              color: var(--color-text-muted);
              padding: 0 0.25rem;
            ">{{ tab.count }}</span>
          }
        </button>
      }
    </div>
  `,
})
export class TabBarComponent {
  readonly tabs = input.required<TabItem[]>();
  readonly activeTab = input.required<string>();
  readonly variant = input<'default' | 'glass' | 'underline'>('default');

  readonly tabChange = output<string>();
}
