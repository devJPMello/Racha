import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

/** Chamadas sem resposta declarada. Qualquer uma faz o teste falhar (veja `setup.ts`). */
export const unhandledRequests: string[] = [];

const catchAll = http.all('*', ({ request }) => {
  unhandledRequests.push(`${request.method} ${request.url}`);
  return HttpResponse.error();
});

/** O cabeçalho de todo grupo mostra o saldo. Os testes sobre saldos declaram o seu por cima. */
const noBalances = http.get('*/api/groups/:groupId/balances', () =>
  HttpResponse.json({ members: [], transfers: [], strategy: 'EXACT' }),
);

/** API simulada. Cada teste declara as respostas de que precisa com `server.use`. */
export const server = setupServer(noBalances, catchAll);
