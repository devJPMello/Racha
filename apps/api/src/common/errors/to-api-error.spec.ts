import { BadRequestException, HttpStatus } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { AppException } from './app.exception';
import { toApiError } from './to-api-error';

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('detalhe interno', {
    code,
    clientVersion: 'test',
  });
}

describe('toApiError', () => {
  it('preserva código, mensagem e detalhes de um erro de negócio', () => {
    const details = [{ field: 'email', message: 'já cadastrado' }];
    const exception = new AppException(HttpStatus.CONFLICT, 'CONFLICT', 'E-mail em uso', details);

    expect(toApiError(exception)).toEqual({
      statusCode: 409,
      code: 'CONFLICT',
      message: 'E-mail em uso',
      details,
    });
  });

  it('padroniza exceções HTTP do framework sem repassar a mensagem original', () => {
    expect(toApiError(new BadRequestException('Unexpected token in JSON'))).toEqual({
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Requisição inválida',
    });
  });

  it.each([
    ['P2002', 409, 'CONFLICT'],
    ['P2025', 404, 'NOT_FOUND'],
    ['P2010', 500, 'INTERNAL_ERROR'],
  ])('traduz o erro %s do Prisma', (prismaCode, statusCode, code) => {
    expect(toApiError(prismaError(prismaCode))).toMatchObject({ statusCode, code });
  });

  it('respeita o status de erros do body-parser', () => {
    expect(toApiError(Object.assign(new Error('too large'), { status: 413 }))).toMatchObject({
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
    });
  });

  it.each([new Error('senha do banco: 123'), 'texto', undefined, { status: 503 }])(
    'esconde os detalhes de um erro inesperado (%p)',
    (exception) => {
      expect(toApiError(exception)).toEqual({
        statusCode: 500,
        code: 'INTERNAL_ERROR',
        message: 'Erro interno. Tente novamente.',
      });
    },
  );
});
