import { HttpStatus } from '@nestjs/common';
import type { Page } from '@racha/shared';
import { AppException } from './errors/app.exception';

export function invalidCursor(): AppException {
  return new AppException(HttpStatus.BAD_REQUEST, 'INVALID_CURSOR', 'Cursor de paginação inválido');
}

/**
 * Monta a página a partir de uma consulta feita com `take: limit + 1`:
 * o item excedente só indica que existe uma próxima página.
 */
export function toPage<Row, Item>(
  rows: Row[],
  limit: number,
  toItem: (row: Row) => Item,
  cursorOf: (row: Row) => string,
): Page<Item> {
  const visible = rows.slice(0, limit);
  const last = visible.at(-1);

  return {
    items: visible.map(toItem),
    nextCursor: rows.length > limit && last ? cursorOf(last) : null,
  };
}
