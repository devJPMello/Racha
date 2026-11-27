import { createHash, randomBytes } from 'node:crypto';

/** Token aleatório de 256 bits, seguro para usar em URL. */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Só o hash vai para o banco: um vazamento não entrega tokens utilizáveis. Como o token tem
 * 256 bits aleatórios, um hash rápido basta (não há o que adivinhar, ao contrário de senhas).
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
