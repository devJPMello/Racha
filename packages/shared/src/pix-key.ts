import { z } from 'zod';
import type { PixKeyType } from './enums.js';

/** Tamanho máximo de uma chave Pix (e-mail). */
export const MAX_PIX_KEY_LENGTH = 77;

const digitsOf = (value: string) => value.replace(/\D/g, '');
const isRepeated = (value: string) => /^(.)\1+$/.test(value);

/** Dígito verificador: soma ponderada módulo 11; restos 0 e 1 resultam em 0. */
function checkDigit(values: number[], weights: number[]): number {
  const sum = values.reduce((total, value, index) => total + value * weights[index]!, 0);
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

const CPF_WEIGHTS = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
const CNPJ_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

function normalizeCpf(input: string): string | null {
  if (!/^[\d.\-\s]+$/.test(input)) return null;
  const cpf = digitsOf(input);
  if (cpf.length !== 11 || isRepeated(cpf)) return null;

  const values = [...cpf].map(Number);
  const first = checkDigit(values.slice(0, 9), CPF_WEIGHTS.slice(1));
  const second = checkDigit(values.slice(0, 10), CPF_WEIGHTS);
  return first === values[9] && second === values[10] ? cpf : null;
}

/**
 * Aceita o CNPJ numérico e o alfanumérico (letras nas 12 primeiras posições).
 * No cálculo, cada caractere vale o seu código ASCII menos 48, o que mantém o valor dos números.
 */
function normalizeCnpj(input: string): string | null {
  const cnpj = input.toUpperCase().replace(/[.\-/\s]/g, '');
  if (!/^[A-Z\d]{12}\d{2}$/.test(cnpj) || isRepeated(cnpj)) return null;

  const values = [...cnpj].map((char) => char.charCodeAt(0) - 48);
  const first = checkDigit(values.slice(0, 12), CNPJ_WEIGHTS.slice(1));
  const second = checkDigit(values.slice(0, 13), CNPJ_WEIGHTS);
  return first === values[12] && second === values[13] ? cnpj : null;
}

function normalizeEmail(input: string): string | null {
  const email = input.trim().toLowerCase();
  return email.length <= MAX_PIX_KEY_LENGTH && z.email().safeParse(email).success ? email : null;
}

/** O Pix registra telefones no formato internacional: `+5563999998888`. */
function normalizePhone(input: string): string | null {
  if (!/^\+?[\d\s().-]+$/.test(input.trim())) return null;
  const digits = digitsOf(input);

  if (input.trim().startsWith('+')) {
    return /^[1-9]\d{9,14}$/.test(digits) ? `+${digits}` : null;
  }
  // Número nacional: DDD + 8 ou 9 dígitos.
  return /^[1-9]{2}\d{8,9}$/.test(digits) ? `+55${digits}` : null;
}

function normalizeRandomKey(input: string): string | null {
  const key = input.trim().toLowerCase();
  return z.guid().safeParse(key).success ? key : null;
}

const NORMALIZERS: Record<PixKeyType, (input: string) => string | null> = {
  CPF: normalizeCpf,
  CNPJ: normalizeCnpj,
  EMAIL: normalizeEmail,
  PHONE: normalizePhone,
  RANDOM: normalizeRandomKey,
};

/**
 * Converte a chave para o formato em que o Pix a registra.
 * Retorna `null` se ela não for válida para o tipo informado.
 */
export function normalizePixKey(type: PixKeyType, input: string): string | null {
  return NORMALIZERS[type](input.trim());
}
