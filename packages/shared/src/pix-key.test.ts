import { describe, expect, it } from 'vitest';
import type { PixKeyType } from './enums.js';
import { normalizePixKey } from './pix-key.js';
import { updateProfileSchema } from './users.js';

// Documentos e telefones abaixo são fictícios.
describe('normalizePixKey', () => {
  it.each<[PixKeyType, string, string]>([
    ['CPF', '529.982.247-25', '52998224725'],
    ['CPF', ' 52998224725 ', '52998224725'],
    ['CNPJ', '11.222.333/0001-81', '11222333000181'],
    ['CNPJ', '12.abc.345/01de-35', '12ABC34501DE35'],
    ['EMAIL', ' Ana@Example.com ', 'ana@example.com'],
    ['PHONE', '(63) 99999-8888', '+5563999998888'],
    ['PHONE', '+55 63 99999-8888', '+5563999998888'],
    ['RANDOM', '123E4567-E89B-12D3-A456-426614174000', '123e4567-e89b-12d3-a456-426614174000'],
  ])('normaliza %s %s', (type, input, expected) => {
    expect(normalizePixKey(type, input)).toBe(expected);
  });

  it.each<[PixKeyType, string]>([
    ['CPF', '529.982.247-24'], // dígito verificador errado
    ['CPF', '111.111.111-11'], // sequência repetida
    ['CPF', '5299822472'], // curto
    ['CPF', 'a529.982.247-25'], // caractere estranho
    ['CNPJ', '11.222.333/0001-82'],
    ['CNPJ', '12.ABC.345/01DE-36'],
    ['CNPJ', '00.000.000/0000-00'],
    ['EMAIL', 'sem-arroba'],
    ['EMAIL', `${'a'.repeat(70)}@example.com`], // passa de 77 caracteres
    ['PHONE', '99999-8888'], // sem DDD
    ['PHONE', 'telefone 63999998888'],
    ['RANDOM', 'nao-e-uuid'],
  ])('rejeita %s %s', (type, input) => {
    expect(normalizePixKey(type, input)).toBeNull();
  });
});

describe('updateProfileSchema', () => {
  it('normaliza a chave e a cidade', () => {
    const result = updateProfileSchema.parse({
      pix: { type: 'CPF', key: '529.982.247-25', city: '  São José dos Campos ' },
    });

    expect(result.pix).toEqual({ type: 'CPF', key: '52998224725', city: 'São José dos Ca' });
  });

  it('aponta o campo da chave quando ela não combina com o tipo', () => {
    const result = updateProfileSchema.safeParse({ pix: { type: 'CPF', key: 'ana@example.com' } });

    expect(result.error?.issues[0]?.path).toEqual(['pix', 'key']);
  });

  it('aceita remover a chave com null', () => {
    expect(updateProfileSchema.parse({ pix: null })).toEqual({ pix: null });
  });

  it('rejeita uma atualização vazia', () => {
    expect(updateProfileSchema.safeParse({}).success).toBe(false);
  });
});
