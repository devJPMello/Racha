import { HttpStatus, StandardSchemaValidationPipe } from '@nestjs/common';
import { AppException } from '../errors/app.exception';

/** Valida os parâmetros que declaram um schema, como em `@Body({ schema })`. */
export const validationPipe = new StandardSchemaValidationPipe({
  exceptionFactory: (issues) =>
    new AppException(
      HttpStatus.BAD_REQUEST,
      'VALIDATION_ERROR',
      'Dados inválidos',
      issues.map((issue) => ({
        field: (issue.path ?? [])
          .map((segment) => String(typeof segment === 'object' ? segment.key : segment))
          .join('.'),
        message: issue.message,
      })),
    ),
});
