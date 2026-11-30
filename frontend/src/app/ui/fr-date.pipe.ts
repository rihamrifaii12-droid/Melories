import { Pipe, PipeTransform } from '@angular/core';

const frenchDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const calendarDate = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

@Pipe({ name: 'frDate' })
export class FrDatePipe implements PipeTransform {
  transform(value: string | Date | null | undefined): string {
    if (!value) return '—';
    const date = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(date.getTime())) return '—';
    const format = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? calendarDate : frenchDate;
    return 'le ' + format.format(date);
  }
}
