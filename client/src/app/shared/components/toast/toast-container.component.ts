import { Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { ToastMessage } from '../../types/index';

interface ToastConfig {
  bg:     string;
  border: string;
  icon:   string;
  iconBg: string;
  color:  string;
}

const TOAST_CONFIGS: Record<ToastMessage['type'], ToastConfig> = {
  success: {
    bg:     'rgba(240,253,250,0.97)',
    border: 'rgba(16,185,129,0.25)',
    iconBg: 'rgba(16,185,129,0.12)',
    icon:   '#10b981',
    color:  '#065f46',
  },
  error: {
    bg:     'rgba(254,242,242,0.97)',
    border: 'rgba(239,68,68,0.25)',
    iconBg: 'rgba(239,68,68,0.12)',
    icon:   '#ef4444',
    color:  '#7f1d1d',
  },
  warning: {
    bg:     'rgba(255,251,235,0.97)',
    border: 'rgba(245,158,11,0.25)',
    iconBg: 'rgba(245,158,11,0.12)',
    icon:   '#f59e0b',
    color:  '#78350f',
  },
  info: {
    bg:     'rgba(239,246,255,0.97)',
    border: 'rgba(59,130,246,0.25)',
    iconBg: 'rgba(59,130,246,0.12)',
    icon:   '#3b82f6',
    color:  '#1e3a5f',
  },
};

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    <div
      class="fixed bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2.5 pointer-events-none"
      style="max-width: 360px; width: calc(100vw - 2rem);"
    >
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="flex items-start gap-3.5 p-4 rounded-2xl pointer-events-auto animate-toast-in"
          [style.background]="cfg(toast.type).bg"
          [style.border]="'1px solid ' + cfg(toast.type).border"
          style="box-shadow: 0 16px 40px rgba(0,0,0,0.12), 0 4px 8px rgba(0,0,0,0.06); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);"
          role="alert"
        >
          <!-- Icon -->
          <div
            class="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
            [style.background]="cfg(toast.type).iconBg"
          >
            <svg
              width="15" height="15" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
              [style.stroke]="cfg(toast.type).icon"
            >
              <path [attr.d]="iconPath(toast.type)"></path>
            </svg>
          </div>

          <!-- Message -->
          <p
            class="flex-1 text-sm font-medium leading-relaxed"
            [style.color]="cfg(toast.type).color"
          >
            {{ toast.message }}
          </p>

          <!-- Dismiss button -->
          <button
            class="flex-shrink-0 w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-150 opacity-50 hover:opacity-100"
            [style.color]="cfg(toast.type).color"
            (click)="toastService.remove(toast.id)"
            aria-label="Dismiss"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);

  cfg(type: ToastMessage['type']): ToastConfig {
    return TOAST_CONFIGS[type];
  }

  iconPath(type: ToastMessage['type']): string {
    const paths: Record<ToastMessage['type'], string> = {
      success: 'M20 6L9 17l-5-5',
      error:   'M18 6L6 18M6 6l12 12',
      warning: 'M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z',
      info:    'M12 16v-4m0-4h.01M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z',
    };
    return paths[type];
  }
}
