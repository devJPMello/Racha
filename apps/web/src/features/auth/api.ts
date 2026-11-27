import type { AuthSession, LoginInput, RegisterInput } from '@racha/shared';
import { send } from '../../lib/api/send';
import { session } from '../../lib/api/session';

async function start(path: string, body: LoginInput | RegisterInput): Promise<void> {
  session.signIn(await send<AuthSession>(path, { method: 'POST', body }));
}

export const login = (input: LoginInput) => start('/auth/login', input);

export const register = (input: RegisterInput) => start('/auth/register', input);
