import { Injectable } from '@nestjs/common';

export interface Balance {
  memberId: string;
  /** Positivo: tem a receber. Negativo: deve. */
  balanceCents: number;
}

export interface Transfer {
  fromMemberId: string;
  toMemberId: string;
  amountCents: number;
}

/** `EXACT` garante o menor número de transferências; `GREEDY` é uma aproximação. */
export type SimplificationStrategy = 'EXACT' | 'GREEDY';

export interface Simplification {
  transfers: Transfer[];
  strategy: SimplificationStrategy;
}

/**
 * Máximo de pessoas para a busca exata, contado depois de resolver os pares opostos.
 * O custo dobra a cada pessoa a mais: com 16 são cerca de 1 milhão de passos.
 */
export const EXACT_LIMIT = 16;

/**
 * Calcula as transferências que zeram os saldos de um grupo. Não acessa o banco.
 *
 * ## A ideia
 *
 * Com `n` pessoas de saldo não nulo, `n - 1` transferências sempre bastam: cada uma pode zerar
 * pelo menos uma pessoa, e a última zera duas. Se as pessoas puderem ser separadas em `k` grupos
 * em que cada um soma zero, cada grupo se resolve sozinho com `tamanho - 1` transferências,
 * totalizando `n - k`. Logo:
 *
 *     mínimo de transferências = n - (maior número de grupos disjuntos que somam zero)
 *
 * Encontrar esse maior `k` é um problema NP-difícil, mas grupos de amigos são pequenos o
 * bastante para uma busca exata.
 *
 * ## Os passos
 *
 * 1. Pares opostos (+30 e -30) são resolvidos direto. Isso nunca piora o resultado: se os dois
 *    estivessem em grupos diferentes, `{+30, -30}` mais a união das sobras (que também soma
 *    zero) daria a mesma quantidade de grupos.
 * 2. Com até {@link EXACT_LIMIT} pessoas restantes, programação dinâmica sobre subconjuntos
 *    encontra a divisão com mais grupos.
 * 3. Cada grupo (ou todo mundo, acima do limite) é resolvido pelo algoritmo guloso.
 */
@Injectable()
export class DebtSimplificationService {
  simplify(balances: Balance[]): Simplification {
    assertValid(balances);

    const pending = balances.filter((balance) => balance.balanceCents !== 0);
    const { transfers: pairs, remaining } = settleOppositePairs(pending);
    const exact = remaining.length <= EXACT_LIMIT;
    const groups = exact ? partitionIntoZeroSumGroups(remaining) : [remaining];

    return {
      transfers: [...pairs, ...groups.flatMap(settleGreedily)],
      strategy: exact ? 'EXACT' : 'GREEDY',
    };
  }
}

function assertValid(balances: Balance[]): void {
  const ids = new Set(balances.map((balance) => balance.memberId));
  const total = balances.reduce((sum, balance) => sum + balance.balanceCents, 0);

  if (ids.size !== balances.length) {
    throw new Error('Há membros repetidos nos saldos');
  }
  if (!balances.every((balance) => Number.isSafeInteger(balance.balanceCents))) {
    throw new Error('Os saldos precisam ser inteiros em centavos');
  }
  // Se não somar zero, há um erro no cálculo dos saldos: melhor falhar do que sugerir pagamentos.
  if (total !== 0) {
    throw new Error(`Os saldos deveriam somar zero, mas somam ${total}`);
  }
}

/** Passo 1: quem deve exatamente o que outra pessoa tem a receber paga direto a ela. */
function settleOppositePairs(balances: Balance[]) {
  const transfers: Transfer[] = [];
  const settled = new Set<Balance>();
  // Credores ainda livres, agrupados pelo valor a receber.
  const creditors = new Map<number, Balance[]>();

  for (const creditor of balances.filter((b) => b.balanceCents > 0)) {
    const sameAmount = creditors.get(creditor.balanceCents);
    if (sameAmount) {
      sameAmount.push(creditor);
    } else {
      creditors.set(creditor.balanceCents, [creditor]);
    }
  }

  for (const debtor of balances.filter((b) => b.balanceCents < 0)) {
    const creditor = creditors.get(-debtor.balanceCents)?.shift();
    if (creditor) {
      transfers.push({
        fromMemberId: debtor.memberId,
        toMemberId: creditor.memberId,
        amountCents: creditor.balanceCents,
      });
      settled.add(debtor).add(creditor);
    }
  }

  return { transfers, remaining: balances.filter((balance) => !settled.has(balance)) };
}

/**
 * Passo 2: divide as pessoas no maior número possível de grupos que somam zero.
 *
 * Um subconjunto é representado pelos bits de um número (`0b101` = pessoas 0 e 2).
 * `best[subconjunto]` é o máximo de vezes que a soma acumulada zera quando suas pessoas são
 * enfileiradas na melhor ordem. Cada vez que zera, fecha um grupo. Para calculá-lo, basta
 * testar quem fica por último:
 *
 *     best[s] = max(best[s sem i], para cada i em s) + (soma[s] == 0 ? 1 : 0)
 *
 * Tempo O(n · 2ⁿ), memória O(2ⁿ).
 */
function partitionIntoZeroSumGroups(people: Balance[]): Balance[][] {
  const size = 1 << people.length;
  const sum = new Float64Array(size); // exato para inteiros até 2⁵³
  const best = new Uint8Array(size);

  for (let subset = 1; subset < size; subset++) {
    const lowestBit = subset & -subset;
    const lowestIndex = 31 - Math.clz32(lowestBit);
    sum[subset] = sum[subset ^ lowestBit]! + people[lowestIndex]!.balanceCents;

    let bestWithout = 0;
    for (let rest = subset; rest !== 0; rest &= rest - 1) {
      bestWithout = Math.max(bestWithout, best[subset ^ (rest & -rest)]!);
    }
    best[subset] = bestWithout + (sum[subset] === 0 ? 1 : 0);
  }

  // Refaz o caminho: a partir de todos, retira quem justifica o valor de `best`.
  const groups: Balance[][] = [];
  let group: Balance[] = [];

  for (let subset = size - 1; subset !== 0;) {
    const target = best[subset]! - (sum[subset] === 0 ? 1 : 0);
    const index = people.findIndex(
      (_, i) => (subset & (1 << i)) !== 0 && best[subset ^ (1 << i)] === target,
    );
    group.push(people[index]!);
    subset ^= 1 << index;

    // A soma do que resta zerou, então os retirados desde o último corte também somam zero.
    if (sum[subset] === 0) {
      groups.push(group);
      group = [];
    }
  }

  return groups;
}

/**
 * Passo 3: o maior devedor paga ao maior credor o menor dos dois valores, até zerar todos.
 * Usa no máximo `n - 1` transferências. Empates seguem a ordem recebida.
 */
export function settleGreedily(balances: Balance[]): Transfer[] {
  const open = balances.map((balance) => ({ ...balance }));
  const transfers: Transfer[] = [];

  for (;;) {
    let creditor: Balance | undefined;
    let debtor: Balance | undefined;
    for (const person of open) {
      if (person.balanceCents > (creditor?.balanceCents ?? 0)) creditor = person;
      if (person.balanceCents < (debtor?.balanceCents ?? 0)) debtor = person;
    }
    if (!creditor || !debtor) {
      return transfers;
    }

    const amountCents = Math.min(creditor.balanceCents, -debtor.balanceCents);
    creditor.balanceCents -= amountCents;
    debtor.balanceCents += amountCents;
    transfers.push({
      fromMemberId: debtor.memberId,
      toMemberId: creditor.memberId,
      amountCents,
    });
  }
}
