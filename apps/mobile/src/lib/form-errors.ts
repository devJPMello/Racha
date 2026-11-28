import { errorMessage, RequestError } from '@racha/shared';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

/**
 * Mostra um erro da API no formulário: os problemas de campos conhecidos aparecem junto deles e a
 * mensagem geral fica em `errors.root`.
 */
export function showRequestError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  /** Nome do campo na API → nome no formulário. */
  fields: Partial<Record<string, Path<T>>> = {},
): void {
  if (error instanceof RequestError) {
    for (const detail of error.details) {
      const field = fields[detail.field];
      if (field) setError(field, { message: detail.message });
    }
  }
  setError('root', { message: errorMessage(error) });
}
