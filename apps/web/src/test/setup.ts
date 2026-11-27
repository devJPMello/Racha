import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect } from 'vitest';
import { session } from '../lib/api/session';
import { server, unhandledRequests } from './server';

// O jsdom não implementa as janelas modais. Basta o suficiente para abrir e fechar.
Object.assign(HTMLDialogElement.prototype, {
  showModal(this: HTMLDialogElement) {
    this.open = true;
  },
  close(this: HTMLDialogElement) {
    this.open = false;
  },
});

// O jsdom também não mede elementos; os gráficos usam o tamanho inicial.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Nem rola a página.
window.scrollTo = () => {};

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));

afterEach(() => {
  cleanup();
  server.resetHandlers();
  session.reset();
  expect(unhandledRequests.splice(0), 'chamadas sem resposta declarada').toEqual([]);
});

afterAll(() => server.close());
