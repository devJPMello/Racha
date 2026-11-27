import { AppException } from '../common/errors/app.exception';
import { decodeExpenseCursor, encodeExpenseCursor } from './expense-cursor';

describe('cursor de despesas', () => {
  const cursor = { date: new Date('2026-03-15'), id: '019a0000-0000-7000-8000-000000000001' };
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

  it('volta ao valor original', () => {
    expect(decodeExpenseCursor(encodeExpenseCursor(cursor))).toEqual(cursor);
  });

  it.each([
    ['texto solto', 'abc'],
    ['data impossível', encode(['2026-02-30', cursor.id])],
    ['id inválido', encode(['2026-03-15', '1'])],
    ['formato errado', encode({ date: '2026-03-15' })],
  ])('rejeita %s', (_case, value) => {
    expect(() => decodeExpenseCursor(value)).toThrow(AppException);
  });
});
