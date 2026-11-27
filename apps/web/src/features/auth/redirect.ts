/** Parâmetro com o endereço para voltar depois de entrar. */
export const RETURN_PARAM = 'voltar';

/**
 * Aceita apenas caminhos do próprio app. Sem isso, um link como `?voltar=//site-falso.com`
 * levaria a pessoa para fora logo depois de digitar a senha.
 */
export function safeReturnPath(value: string | null): string {
  return value && /^\/(?![/\\])/.test(value) ? value : '/';
}

export function withReturnPath(path: string, returnTo: string): string {
  return returnTo === '/' ? path : `${path}?${new URLSearchParams({ [RETURN_PARAM]: returnTo })}`;
}
