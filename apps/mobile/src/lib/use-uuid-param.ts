import { useLocalSearchParams } from 'expo-router';
import { z } from 'zod';

/**
 * Parâmetro de rota que vai parar no caminho de uma chamada à API. Como o endereço pode vir de um
 * link ou de uma notificação, só um UUID é aceito; qualquer outra coisa vira `undefined`.
 */
export function useUuidParam(name: string): string | undefined {
  const params = useLocalSearchParams();
  return z.uuid().safeParse(params[name]).data;
}
