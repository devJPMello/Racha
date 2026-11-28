import {
  type AuthSession,
  type LoginInput,
  type RegisterInput,
  RequestError,
  type User,
} from '@racha/shared';
import { send } from './send';
import { secureTokenStore, type TokenStore } from './token-store';

export type SessionState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: User }
  /** Não foi possível falar com o servidor, então não se sabe se a sessão ainda vale. */
  | { status: 'offline' };

/**
 * Sessão do usuário. O access token fica só em memória; o refresh token, no cofre do sistema.
 *
 * O refresh token vale uma vez só, então tudo o que o usa entra em uma fila.
 */
export class Session {
  private state: SessionState = { status: 'loading' };
  private token: string | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private pendingRefresh: Promise<string | null> | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly store: TokenStore) {}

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

  signIn(credentials: LoginInput): Promise<void> {
    return this.start('/auth/login', credentials);
  }

  /** Cria a conta e já entra nela. */
  register(account: RegisterInput): Promise<void> {
    return this.start('/auth/register', account);
  }

  /** Depois de editar o perfil. */
  setUser(user: User): void {
    if (this.state.status === 'authenticated') this.setState({ status: 'authenticated', user });
  }

  private async start(path: string, body: LoginInput | RegisterInput): Promise<void> {
    const auth = await send<AuthSession>(path, { method: 'POST', body });
    await this.exclusive(() => this.apply(auth));
  }

  /**
   * Renova a sessão. Chamadas simultâneas compartilham a mesma requisição. Retorna o novo access
   * token, ou `null` se a sessão acabou. Lança em falhas temporárias, mantendo a sessão.
   */
  refresh(): Promise<string | null> {
    this.pendingRefresh ??= this.exclusive(() => this.requestRefresh()).finally(() => {
      this.pendingRefresh = null;
    });
    return this.pendingRefresh;
  }

  /**
   * Precisa alcançar o servidor: é ele que revoga a sessão e para de enviar notificações para
   * este aparelho. Sem conexão, falha e a pessoa continua dentro.
   */
  signOut(): Promise<void> {
    return this.exclusive(async () => {
      const refreshToken = await this.store.read();
      if (refreshToken) {
        await send('/auth/logout', { method: 'POST', body: { refreshToken } });
      }
      await this.end();
    });
  }

  /** Volta ao estado inicial. Usado entre testes. */
  reset(): void {
    this.token = null;
    this.queue = Promise.resolve();
    this.pendingRefresh = null;
    this.setState({ status: 'loading' });
  }

  private exclusive<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    // A falha de uma tarefa é de quem a pediu e não trava as seguintes.
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async requestRefresh(): Promise<string | null> {
    const refreshToken = await this.store.read();
    if (!refreshToken) {
      await this.end();
      return null;
    }
    try {
      const auth = await send<AuthSession>('/auth/refresh', {
        method: 'POST',
        body: { refreshToken },
      });
      await this.apply(auth);
      return auth.accessToken;
    } catch (error) {
      if (!(error instanceof RequestError) || error.status !== 401) throw error;
      await this.end();
      return null;
    }
  }

  private async apply({ accessToken, refreshToken, user }: AuthSession): Promise<void> {
    // Gravado antes de qualquer uso: o token anterior já não vale.
    await this.store.write(refreshToken!);
    this.token = accessToken;
    this.setState({ status: 'authenticated', user });
  }

  private async end(): Promise<void> {
    await this.store.clear();
    this.token = null;
    this.setState({ status: 'anonymous' });
  }

  private setState(state: SessionState): void {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}

export const session = new Session(secureTokenStore);
