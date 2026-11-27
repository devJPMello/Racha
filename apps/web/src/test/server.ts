import { setupServer } from 'msw/node';

/** API simulada. Cada teste declara as respostas de que precisa com `server.use`. */
export const server = setupServer();
