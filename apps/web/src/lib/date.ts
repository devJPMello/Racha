import { formatDay, today } from '@racha/shared';

/** Mostra o dia de um instante, no fuso de quem está usando. */
export function formatInstant(instant: string): string {
  return formatDay(today(new Date(instant)));
}

const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

export const formatTime = (instant: string) => timeFormat.format(new Date(instant));

/** Título de um grupo de eventos: `Hoje`, `Ontem` ou a data. */
export function dayHeading(instant: string, now = new Date()): string {
  const day = today(new Date(instant));
  if (day === today(now)) return 'Hoje';
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return day === today(yesterday) ? 'Ontem' : formatDay(day);
}
