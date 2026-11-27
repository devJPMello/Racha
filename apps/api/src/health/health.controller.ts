import { Controller, Get, HttpStatus, Logger } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse } from '@nestjs/swagger';
import { apiErrorSchema } from '@racha/shared';
import { z } from 'zod';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import { Public } from '../auth/decorators/public.decorator';

const healthSchema = z.strictObject({ status: z.literal('ok'), database: z.literal('up') });

@Public()
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Verifica se a API e o banco estão respondendo' })
  @ApiOkResponse({ standardSchema: healthSchema })
  @ApiServiceUnavailableResponse({ standardSchema: apiErrorSchema })
  async check(): Promise<z.infer<typeof healthSchema>> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      // O detalhe fica no log; a resposta não expõe informações do banco.
      this.logger.error({ err: error, msg: 'Banco de dados indisponível' });
      throw new AppException(
        HttpStatus.SERVICE_UNAVAILABLE,
        'DATABASE_UNAVAILABLE',
        'Banco de dados indisponível',
      );
    }

    return { status: 'ok', database: 'up' };
  }
}
