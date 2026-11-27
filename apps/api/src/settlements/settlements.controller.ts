import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  apiErrorSchema,
  type CreateSettlementInput,
  createSettlementSchema,
  type Page,
  type PaginationQuery,
  paginationSchema,
  type Settlement,
  settlementPageSchema,
  settlementSchema,
} from '@racha/shared';
import { z } from 'zod';
import type { GroupMember } from '../generated/prisma/client';
import { CurrentMember, GroupScoped } from '../groups/membership/decorators';
import { SettlementsService } from './settlements.service';

@ApiTags('settlements')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('groups/:groupId/settlements')
export class SettlementsController {
  constructor(private readonly settlements: SettlementsService) {}

  @Post()
  @GroupScoped()
  @ApiOperation({ summary: 'Registra uma quitação (quem paga, quem recebe ou um admin)' })
  @ApiCreatedResponse({ standardSchema: settlementSchema })
  @ApiForbiddenResponse({ standardSchema: apiErrorSchema })
  @ApiUnprocessableEntityResponse({
    standardSchema: apiErrorSchema,
    description: 'Valor acima da dívida ou há alguém de fora do grupo',
  })
  create(
    @CurrentMember() member: GroupMember,
    @Body({ schema: createSettlementSchema }) input: CreateSettlementInput,
  ): Promise<Settlement> {
    return this.settlements.create(member, input);
  }

  @Get()
  @GroupScoped()
  @ApiOperation({ summary: 'Lista as quitações, das mais recentes para as mais antigas' })
  @ApiOkResponse({ standardSchema: settlementPageSchema })
  list(
    @CurrentMember() member: GroupMember,
    @Query({ schema: paginationSchema }) query: PaginationQuery,
  ): Promise<Page<Settlement>> {
    return this.settlements.list(member, query);
  }

  @Delete(':settlementId')
  @GroupScoped()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Desfaz uma quitação' })
  @ApiNoContentResponse()
  @ApiForbiddenResponse({ standardSchema: apiErrorSchema })
  remove(
    @CurrentMember() member: GroupMember,
    @Param('settlementId', { schema: z.uuid() }) settlementId: string,
  ): Promise<void> {
    return this.settlements.remove(member, settlementId);
  }
}
