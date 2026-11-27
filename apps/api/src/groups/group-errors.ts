import { HttpStatus } from '@nestjs/common';
import { AppException } from '../common/errors/app.exception';

/** 404 e não 403: quem está de fora não deve descobrir que o grupo existe. */
export function groupNotFound(): AppException {
  return new AppException(HttpStatus.NOT_FOUND, 'GROUP_NOT_FOUND', 'Grupo não encontrado');
}
