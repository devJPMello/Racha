import { z } from 'zod';
import { invalidCursor } from '../common/pagination';

/** Posição na lista, ordenada por data e, dentro do mesmo dia, por id. */
export interface ExpenseCursor {
  date: Date;
  id: string;
}

const payloadSchema = z.tuple([z.iso.date(), z.uuid()]);

export function encodeExpenseCursor({ date, id }: ExpenseCursor): string {
  const payload = [date.toISOString().slice(0, 10), id];
  return Buffer.from(JSON.stringify(payload)).toString('base64url');
}

export function decodeExpenseCursor(cursor: string): ExpenseCursor {
  try {
    const json: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    const [date, id] = payloadSchema.parse(json);
    return { date: new Date(date), id };
  } catch {
    throw invalidCursor();
  }
}
