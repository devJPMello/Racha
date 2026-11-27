import type { AuthSession, User } from '@racha/shared';
import { RequestError } from './errors';
import { send } from './send';

export type SessionState =
  | { status: 'loading' }
  /** `signedOut` distingue quem saiu de propósito de quem teve a sessão vencida. */
  | { status: 'anonymous'; signedOut?: true }
  | { status: 'authenticated'; user: User }
  /** Não foi possível falar com o servidor, então não se sabe se há sessão. */
  | { status: 'offline' };

type Message = 'signed-in' | 'signed-out';

const LOCK_NAME = 'racha:session';

/**
 * Impede que duas abas usem o mesmo refresh token ao mesmo tempo: ele vale uma vez só, e a
 * segunda chamada seria recusada. Cada aba espera a sua vez e usa o cookie já atualizado.
 */
function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  if (!('locks' in navigator)) return task();
  return navigator.locks.request(LOCK_NAME, task);
}

/**
 * Sessão do usuário. O access token fica **só em memória**, fora do alcance de quem lê o
 * armazenamento do navegador; o refresh token fica em um cookie `httpOnly`, que o JavaScript não
 * enxerga. Recarregar a página recupera a sessão pelo cookie.
 */
export class Session {
  private state: SessionState = { status: 'loading' };
  private token: string | null = null;
  private pendingRefresh: Promise<string | null> | null = null;
  /** Avança quando a sessão acaba, para ignorar renovações iniciadas antes disso. */
  private generation = 0;
  private readonly listeners = new Set<() => void>();
  private readonly channel =
    typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(LOCK_NAME);

  constructor() {
    // Entrar ou sair em uma aba vale para as outras.
    this.channel?.addEventListener('message', ({ data }: MessageEvent<Message>) => {
      if (data === 'signed-out') this.end({ signedOut: true });
      else void this.restore();
    });
  }

  get accessToken(): string | null {
    return this.token;
  }

  readonly getState = (): SessionState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Recupera a sessão ao abrir o app. */
  async restore(): Promise<void> {
    if (this.state.status === 'offline') this.setState({ status: 'loading' });
    try {
      await this.refresh();
    } catch {
      if (this.state.status === 'loading') this.setState({ status: 'offline' });
    }
  }

  /** Chamado depois de entrar ou criar a conta. */
  signIn(auth: AuthSession): void {
    this.apply(auth);
    this.channel?.postMessage('signed-in' satisfies Message);
  }

  setUser(user: User): void {
    if (this.state.status === 'authenticated') this.setState({ status: 'authenticated', user });
  }

  /**
   * Renova a sessão. Chamadas simultâneas compartilham a mesma requisição. Retorna o novo access
   * token, ou `null` se a sessão acabou. Lança em falhas temporárias, mantendo a sessão.
   */
  refresh(): Promise<string | null> {
    this.pendingRefresh ??= withCrossTabLock(() => this.requestRefresh()).finally(() => {
      this.pendingRefresh = null;
    });
    return this.pendingRefresh;
  }

  async signOut(): Promise<void> {
    // Na fila, para revogar o token mais recente.
    await withCrossTabLock(() => send('/auth/logout', { method: 'POST' }));
    this.end({ signedOut: true });
    this.channel?.postMessage('signed-out' satisfies Message);
  }

  /** Encerra a sessão apenas nesta aba. */
  end({ signedOut }: { signedOut?: true } = {}): void {
    this.generation += 1;
    this.token = null;
    this.setState({ status: 'anonymous', signedOut });
  }

  /** Volta ao estado inicial. Usado entre testes. */
  reset(): void {
    this.generation += 1;
    this.token = null;
    this.pendingRefresh = null;
    this.setState({ status: 'loading' });
  }

  private async requestRefresh(retry = true): Promise<string | null> {
    const startedAt = this.generation;
    try {
      const auth = await send<AuthSession>('/auth/refresh', { method: 'POST' });
      if (startedAt !== this.generation) return null;
      this.apply(auth);
      return auth.accessToken;
    } catch (error) {
      if (!(error instanceof RequestError) || error.status !== 401) throw error;
      // Outra renovação acabou de trocar o cookie: basta repetir com o novo.
      if (retry && error.code === 'REFRESH_TOKEN_ALREADY_USED') {
        return this.requestRefresh(false);
      }
      if (startedAt === this.generation) this.end();
      return null;
    }
  }

  private apply({ accessToken, user }: AuthSession): void {
    this.token = accessToken;
    this.setState({ status: 'authenticated', user });
  }

  private setState(state: SessionState): void {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}

export const session = new Session();
