import { PasswordService } from './password.service';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('gera um hash argon2id com sal aleatório', async () => {
    const [first, second] = await Promise.all([
      service.hash('senha-segura'),
      service.hash('senha-segura'),
    ]);

    expect(first).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(first).not.toBe(second);
  });

  it('confere apenas a senha correta', async () => {
    const hashed = await service.hash('senha-segura');

    await expect(service.verify(hashed, 'senha-segura')).resolves.toBe(true);
    await expect(service.verify(hashed, 'senha-errada')).resolves.toBe(false);
  });

  it('recusa quando não há usuário', async () => {
    await expect(service.verify(undefined, 'qualquer-senha')).resolves.toBe(false);
  });
});
