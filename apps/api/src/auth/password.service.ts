import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';

// Parâmetros recomendados pela OWASP para argon2id, que é o algoritmo padrão da biblioteca.
const HASH_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

@Injectable()
export class PasswordService {
  private decoyHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return hash(password, HASH_OPTIONS);
  }

  /**
   * Sem usuário (`passwordHash` indefinido) a senha ainda é comparada com um hash qualquer,
   * para o tempo de resposta não revelar se o e-mail está cadastrado.
   */
  async verify(passwordHash: string | undefined, password: string): Promise<boolean> {
    const target = passwordHash ?? (await (this.decoyHash ??= this.hash(randomUUID())));
    const matches = await verify(target, password);
    return passwordHash !== undefined && matches;
  }
}
