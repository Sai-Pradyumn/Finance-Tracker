import { signal, computed, Signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';

/**
 * Tiny createResource-style helper standardizing async UI across the app:
 * one consistent `loading` / `error` / `data` triplet so every data view can
 * render skeleton → content → empty/error the same way.
 *
 *   readonly expenses = requestState<Expense[]>();
 *   load() { this.expenses.run(this.svc.getExpenses()); }
 *   // template: @if (expenses.loading()) {…} @else if (expenses.error()) {…}
 */
export interface RequestState<T> {
  readonly data: Signal<T | null>;
  readonly loading: Signal<boolean>;
  readonly error: Signal<string | null>;
  readonly hasData: Signal<boolean>;
  /** Subscribe to `source`, driving the loading/data/error signals. Cancels any in-flight request. */
  run(source: Observable<T>): Subscription;
  set(value: T): void;
  reset(): void;
}

function messageFrom(err: unknown): string {
  if (typeof err === 'string') return err;
  const e = err as { error?: { error?: { message?: string }; message?: string }; message?: string };
  return e?.error?.error?.message ?? e?.error?.message ?? e?.message ?? 'Something went wrong. Please try again.';
}

export function requestState<T>(initial: T | null = null): RequestState<T> {
  const data = signal<T | null>(initial);
  const loading = signal(false);
  const error = signal<string | null>(null);
  let inFlight: Subscription | null = null;

  return {
    data,
    loading,
    error,
    hasData: computed(() => data() !== null),
    run(source: Observable<T>): Subscription {
      inFlight?.unsubscribe();
      loading.set(true);
      error.set(null);
      inFlight = source.subscribe({
        next: v => { data.set(v); loading.set(false); },
        error: e => { error.set(messageFrom(e)); loading.set(false); },
      });
      return inFlight;
    },
    set(value: T): void { data.set(value); error.set(null); },
    reset(): void { inFlight?.unsubscribe(); data.set(initial); loading.set(false); error.set(null); },
  };
}
