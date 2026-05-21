import { Pipe, PipeTransform, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';

@Pipe({ name: 'currencyFormat', standalone: true, pure: false })
export class CurrencyFormatPipe implements PipeTransform {
  private readonly auth = inject(AuthService);

  transform(value: number | null | undefined, currency?: string): string {
    if (value === null || value === undefined) return '—';
    const curr = currency ?? this.auth.currentUser()?.currency ?? 'INR';
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: curr, maximumFractionDigits: 0 }).format(value);
  }
}
