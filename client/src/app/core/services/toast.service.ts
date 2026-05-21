import { Injectable, signal } from '@angular/core';
import { ToastMessage } from '../../shared/types/index';

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<ToastMessage[]>([]);

  private add(type: ToastMessage['type'], message: string, duration = 4000): void {
    const id = crypto.randomUUID();
    this.toasts.update(t => [...t, { id, type, message, duration }]);
    if (duration > 0) {
      setTimeout(() => this.remove(id), duration);
    }
  }

  success(message: string, duration?: number): void {
    this.add('success', message, duration);
  }

  error(message: string, duration?: number): void {
    this.add('error', message, duration);
  }

  warning(message: string, duration?: number): void {
    this.add('warning', message, duration);
  }

  info(message: string, duration?: number): void {
    this.add('info', message, duration);
  }

  remove(id: string): void {
    this.toasts.update(t => t.filter(toast => toast.id !== id));
  }
}
