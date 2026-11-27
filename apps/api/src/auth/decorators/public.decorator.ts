import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Libera a rota de autenticação. Sem este decorator, toda rota exige um token válido. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
