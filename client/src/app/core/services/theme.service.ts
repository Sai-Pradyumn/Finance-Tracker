import { Injectable, signal, computed, effect } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly STORAGE_KEY = 'ft-theme';
  private readonly mq = window.matchMedia('(prefers-color-scheme: dark)');

  readonly mode = signal<ThemeMode>(this.loadSaved());

  readonly isDark = computed(() => {
    const m = this.mode();
    if (m === 'system') return this.mq.matches;
    return m === 'dark';
  });

  constructor() {
    effect(() => this.applyClass(this.isDark()));
    this.mq.addEventListener('change', () => {
      if (this.mode() === 'system') this.applyClass(this.mq.matches);
    });
  }

  setMode(mode: ThemeMode): void {
    this.mode.set(mode);
    localStorage.setItem(this.STORAGE_KEY, mode);
  }

  toggle(): void {
    this.setMode(this.isDark() ? 'light' : 'dark');
  }

  private loadSaved(): ThemeMode {
    return (localStorage.getItem(this.STORAGE_KEY) as ThemeMode | null) ?? 'light';
  }

  private applyClass(dark: boolean): void {
    document.documentElement.classList.toggle('dark', dark);
  }
}
