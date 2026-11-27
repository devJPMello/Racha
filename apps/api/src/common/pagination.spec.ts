import { toPage } from './pagination';

describe('toPage', () => {
  const page = (rows: number[]) => toPage(rows, 2, String, (row) => `depois-de-${row}`);

  it('indica a próxima página quando há item excedente', () => {
    expect(page([1, 2, 3])).toEqual({ items: ['1', '2'], nextCursor: 'depois-de-2' });
  });

  it.each([[[]], [[1]], [[1, 2]]])('encerra quando não há excedente (%j)', (rows) => {
    expect(page(rows).nextCursor).toBeNull();
  });
});
