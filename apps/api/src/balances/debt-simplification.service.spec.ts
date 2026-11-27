import type { Transfer } from '@racha/shared';
import {
  type Balance,
  DebtSimplificationService,
  EXACT_LIMIT,
  settleGreedily,
} from './debt-simplification.service';

const service = new DebtSimplificationService();

/** Cria saldos com ids `m0`, `m1`, ... */
const balancesOf = (...cents: number[]): Balance[] =>
  cents.map((balanceCents, index) => ({ memberId: `m${index}`, balanceCents }));

/** Aplica as transferências e confere que são válidas e zeram todos os saldos. */
function expectToSettle(balances: Balance[], transfers: Transfer[]): void {
  const open = new Map(balances.map((b) => [b.memberId, b.balanceCents]));

  for (const { fromMemberId, toMemberId, amountCents } of transfers) {
    expect(Number.isInteger(amountCents)).toBe(true);
    expect(amountCents).toBeGreaterThan(0);
    expect(fromMemberId).not.toBe(toMemberId);
    // Só paga quem deve e só recebe quem tem a receber.
    expect(open.get(fromMemberId)).toBeLessThan(0);
    expect(open.get(toMemberId)).toBeGreaterThan(0);
    open.set(fromMemberId, open.get(fromMemberId)! + amountCents);
    open.set(toMemberId, open.get(toMemberId)! - amountCents);
  }

  expect([...open.values()].filter((cents) => cents !== 0)).toEqual([]);
}

function solve(...cents: number[]) {
  const balances = balancesOf(...cents);
  const result = service.simplify(balances);
  expectToSettle(balances, result.transfers);
  return result;
}

/**
 * Referência independente e lenta: testa todas as formas de separar o primeiro grupo que soma
 * zero e resolve o restante recursivamente.
 */
function maxZeroSumGroups(cents: number[]): number {
  if (cents.length === 0) return 0;
  const [first, ...others] = cents as [number, ...number[]];
  let best = 0;

  for (let mask = 0; mask < 1 << others.length; mask++) {
    const chosen = others.filter((_, i) => mask & (1 << i));
    if (chosen.reduce((a, b) => a + b, first) === 0) {
      const rest = others.filter((_, i) => !(mask & (1 << i)));
      best = Math.max(best, 1 + maxZeroSumGroups(rest));
    }
  }
  return best;
}

describe('DebtSimplificationService', () => {
  describe('sem nada a pagar', () => {
    it.each([[[]], [[0]], [[0, 0, 0]]])('não sugere transferências para %j', (cents) => {
      expect(service.simplify(balancesOf(...cents))).toEqual({ transfers: [], strategy: 'EXACT' });
    });

    it('ignora quem já está zerado', () => {
      expect(solve(0, 500, 0, -500, 0).transfers).toEqual([
        { fromMemberId: 'm3', toMemberId: 'm1', amountCents: 500 },
      ]);
    });
  });

  describe('2 membros', () => {
    it('faz uma única transferência', () => {
      expect(solve(1_999, -1_999).transfers).toEqual([
        { fromMemberId: 'm1', toMemberId: 'm0', amountCents: 1_999 },
      ]);
    });
  });

  describe('3 membros', () => {
    it('um devedor paga dois credores', () => {
      expect(solve(700, 300, -1_000).transfers).toEqual([
        { fromMemberId: 'm2', toMemberId: 'm0', amountCents: 700 },
        { fromMemberId: 'm2', toMemberId: 'm1', amountCents: 300 },
      ]);
    });

    it('dois devedores pagam um credor', () => {
      expect(solve(1_000, -1, -999).transfers).toHaveLength(2);
    });

    it('encurta uma cadeia: quem só repassaria o dinheiro não aparece', () => {
      // m0 deve a m1, que deve o mesmo a m2: m0 paga direto a m2.
      expect(solve(-400, 0, 400).transfers).toEqual([
        { fromMemberId: 'm0', toMemberId: 'm2', amountCents: 400 },
      ]);
    });
  });

  describe('mínimo de transferências', () => {
    it('é melhor que o algoritmo guloso quando há grupos escondidos', () => {
      const balances = balancesOf(-600, -500, 100, 300, 300, 400);

      const result = solve(-600, -500, 100, 300, 300, 400);

      // Grupos {-600, +300, +300} e {-500, +100, +400}.
      expect(result).toMatchObject({ strategy: 'EXACT' });
      expect(result.transfers).toHaveLength(4);
      expect(settleGreedily(balances)).toHaveLength(5);
    });

    it('resolve pares opostos diretamente', () => {
      expect(solve(50, 80, -80, -50).transfers).toEqual([
        { fromMemberId: 'm2', toMemberId: 'm1', amountCents: 80 },
        { fromMemberId: 'm3', toMemberId: 'm0', amountCents: 50 },
      ]);
    });

    it('lida com vários credores de mesmo valor', () => {
      expect(solve(100, 100, 100, -100, -100, -100).transfers).toHaveLength(3);
    });

    it('coincide com a busca por força bruta em casos aleatórios', () => {
      let seed = 7;
      const random = (max: number) => {
        seed = (seed * 48_271) % 2_147_483_647;
        return seed % max;
      };

      for (let run = 0; run < 1_500; run++) {
        // Valores pequenos geram muitos subgrupos que somam zero.
        const cents = Array.from({ length: 1 + random(6) }, () => random(13) - 6);
        cents.push(-cents.reduce((a, b) => a + b, 0));
        const pending = cents.filter((value) => value !== 0);

        const { transfers } = solve(...cents);

        expect([cents, transfers.length]).toEqual([
          cents,
          pending.length - maxZeroSumGroups(pending),
        ]);
      }
    });
  });

  describe('muitos membros', () => {
    /** Um credor e `debtors` devedores de valores diferentes, sem pares opostos. */
    const oneCreditor = (debtors: number) => {
      const debts = Array.from({ length: debtors }, (_, i) => -(i + 1) * 101);
      return [-debts.reduce((a, b) => a + b, 0), ...debts];
    };

    it('usa a busca exata até o limite', () => {
      const result = solve(...oneCreditor(EXACT_LIMIT - 1));

      expect(result.strategy).toBe('EXACT');
      expect(result.transfers).toHaveLength(EXACT_LIMIT - 1);
    });

    it('passa ao guloso acima do limite', () => {
      const result = solve(...oneCreditor(EXACT_LIMIT));

      expect(result.strategy).toBe('GREEDY');
      expect(result.transfers).toHaveLength(EXACT_LIMIT);
    });

    it('continua exato se os pares opostos reduzirem o problema', () => {
      const pairs = Array.from({ length: 30 }, (_, i) => [i + 1, -(i + 1)]).flat();

      const result = solve(...pairs);

      expect(result.strategy).toBe('EXACT');
      expect(result.transfers).toHaveLength(30);
    });

    it('zera 100 pessoas com no máximo 99 transferências', () => {
      const cents = Array.from({ length: 99 }, (_, i) => ((i * 7_919) % 20_011) - 10_000);
      cents.push(-cents.reduce((a, b) => a + b, 0));

      expect(solve(...cents).transfers.length).toBeLessThanOrEqual(99);
    });

    it('mantém a exatidão com valores muito altos', () => {
      // Acima do que um inteiro de 32 bits comporta.
      const big = 90_000_000_000;

      expect(solve(big, big + 1, -big - 1, -big + 2, -2).transfers).toHaveLength(3);
    });
  });

  it('devolve sempre o mesmo resultado para a mesma entrada', () => {
    const balances = balancesOf(-600, -500, 100, 300, 300, 400);

    expect(service.simplify(balances)).toEqual(service.simplify(balances));
  });

  it('não altera os saldos recebidos', () => {
    const balances = balancesOf(300, -100, -200);

    service.simplify(balances);

    expect(balances).toEqual(balancesOf(300, -100, -200));
  });

  describe('entradas inconsistentes', () => {
    it('recusa saldos que não somam zero', () => {
      expect(() => service.simplify(balancesOf(100, -99))).toThrow(/somar zero/);
    });

    it('recusa centavos fracionados', () => {
      expect(() => service.simplify(balancesOf(0.5, -0.5))).toThrow(/inteiros/);
    });

    it('recusa membro repetido', () => {
      const duplicated = [
        { memberId: 'a', balanceCents: 1 },
        { memberId: 'a', balanceCents: -1 },
      ];

      expect(() => service.simplify(duplicated)).toThrow(/repetidos/);
    });
  });
});
