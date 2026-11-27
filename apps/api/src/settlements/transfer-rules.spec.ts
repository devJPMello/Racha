import { canActOnTransfer, maxTransferCents } from './transfer-rules';

describe('maxTransferCents', () => {
  it.each([
    ['limitado pela dívida', -300, 1_000, 300],
    ['limitado pelo crédito', -1_000, 300, 300],
    ['quem paga não deve', 500, 300, 0],
    ['quem recebe não tem crédito', -500, -300, 0],
    ['pagador zerado', 0, 300, 0],
    ['recebedor zerado', -300, 0, 0],
  ])('%s', (_case, from, to, expected) => {
    expect(maxTransferCents(from, to)).toBe(expected);
  });
});

describe('canActOnTransfer', () => {
  const transfer = { fromMemberId: 'devedor', toMemberId: 'credor' };

  it.each([
    ['quem paga', 'devedor', 'MEMBER' as const, true],
    ['quem recebe', 'credor', 'MEMBER' as const, true],
    ['um admin de fora', 'outro', 'ADMIN' as const, true],
    ['um membro de fora', 'outro', 'MEMBER' as const, false],
  ])('avalia %s', (_who, id, role, expected) => {
    expect(canActOnTransfer({ id, role }, transfer)).toBe(expected);
  });
});
