const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Hoje (`AAAA-MM-DD`) no fuso de quem está usando. `toISOString()` daria a data em UTC, que no
 * Brasil já é o dia seguinte depois das 21h.
 */
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const dayFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

/** Mostra uma data sem horário, sem que o fuso a empurre para o dia anterior. */
export function formatDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return dayFormat.format(new Date(year!, month! - 1, day));
}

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
