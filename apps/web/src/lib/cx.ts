/** Junta classes, ignorando as condicionais que deram falso. */
export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}
