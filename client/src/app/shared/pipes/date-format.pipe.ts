import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'dateFormat', standalone: true })
export class DateFormatPipe implements PipeTransform {
  transform(value: string | Date, format: 'short' | 'medium' | 'long' = 'medium'): string {
    const date = new Date(value);
    const optionsMap: Record<string, Intl.DateTimeFormatOptions> = {
      short: { day: '2-digit', month: 'short' },
      medium: { day: '2-digit', month: 'short', year: 'numeric' },
      long: { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' },
    };
    return date.toLocaleDateString('en-IN', optionsMap[format]);
  }
}
