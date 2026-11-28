import { RequestError } from '@racha/shared';
import { type RequestOptions, send } from './send';
import { session } from './session';

/**
 * Chamada autenticada. Se o access token venceu, renova a sessão e repete a requisição uma vez.
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const usedToken = session.accessToken;
  try {
    return await send<T>(path, options, usedToken);
  } catch (error) {
    if (!(error instanceof RequestError) || error.code !== 'UNAUTHENTICATED') {
      throw error;
    }
    // Se outra requisição já renovou enquanto esta esperava, usa o token novo direto.
    const current = session.accessToken;
    const token = current && current !== usedToken ? current : await session.refresh();
    if (!token) throw error;
    return send<T>(path, options, token);
  }
}
