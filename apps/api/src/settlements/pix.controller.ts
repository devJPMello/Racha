import { Controller, Get, Header, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  apiErrorSchema,
  type PixCharge,
  type PixChargeQuery,
  pixChargeQuerySchema,
  pixChargeSchema,
} from '@racha/shared';
import type { GroupMember } from '../generated/prisma/client';
import { CurrentMember, GroupScoped } from '../groups/membership/decorators';
import { PixService } from './pix.service';

@ApiTags('settlements')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('groups/:groupId/pix')
export class PixController {
  constructor(private readonly pix: PixService) {}

  @Get()
  @GroupScoped()
  @Header('Cache-Control', 'no-store') // a resposta contém a chave Pix de outra pessoa
  @ApiOperation({ summary: 'Pix copia e cola para uma transferência (não processa pagamento)' })
  @ApiOkResponse({ standardSchema: pixChargeSchema })
  @ApiForbiddenResponse({ standardSchema: apiErrorSchema })
  @ApiUnprocessableEntityResponse({
    standardSchema: apiErrorSchema,
    description: 'Valor acima da dívida ou recebedor sem chave Pix',
  })
  charge(
    @CurrentMember() member: GroupMember,
    @Query({ schema: pixChargeQuerySchema }) query: PixChargeQuery,
  ): Promise<PixCharge> {
    return this.pix.createCharge(member, query);
  }
}
