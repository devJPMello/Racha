import type { Split } from '@racha/shared';
import { buildShares } from './expense-shares';

describe('buildShares', () => {
  const members = ['ana', 'bia', 'caio'];
  const equal = (...ids: string[]): Split => ({
    type: 'EQUAL',
    participants: ids.map((memberId) => ({ memberId })),
  });

  function errorOf(run: () => unknown): unknown {
    try {
      run();
    } catch (error) {
      return error;
    }
    throw new Error('Era esperado um erro');
  }

  it('entrega a sobra pela ordem de entrada, não pela ordem enviada', () => {
    const shares = buildShares(100, 'ana', equal('caio', 'bia', 'ana'), members);

    expect(shares.map((share) => [share.memberId, share.amountCents])).toEqual([
      ['ana', 34],
      ['bia', 33],
      ['caio', 33],
    ]);
  });

  it('aponta cada pessoa de fora do grupo', () => {
    const error = errorOf(() => buildShares(100, 'zeca', equal('ana', 'xuxa'), members));

    expect(error).toMatchObject({
      code: 'INVALID_MEMBER',
      details: [{ field: 'payerId' }, { field: 'split.participants.1.memberId' }],
    });
  });

  it('traduz uma soma que não fecha', () => {
    const split: Split = { type: 'EXACT', participants: [{ memberId: 'ana', amountCents: 99 }] };

    const error = errorOf(() => buildShares(100, 'ana', split, members));

    expect(error).toMatchObject({ code: 'SPLIT_MISMATCH' });
  });
});
