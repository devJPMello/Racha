import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  apiErrorSchema,
  type SpendingQuery,
  spendingQuerySchema,
  type SpendingReport,
  spendingReportSchema,
} from '@racha/shared';
import type { GroupMember } from '../generated/prisma/client';
import { CurrentMember, GroupScoped } from '../groups/membership/decorators';
import { SpendingService } from './spending.service';

@ApiTags('expenses')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('groups/:groupId/spending')
export class SpendingController {
  constructor(private readonly spending: SpendingService) {}

  @Get()
  @GroupScoped()
  @ApiOperation({ summary: 'Gastos do grupo por categoria e por pessoa' })
  @ApiOkResponse({ standardSchema: spendingReportSchema })
  report(
    @CurrentMember() member: GroupMember,
    @Query({ schema: spendingQuerySchema }) query: SpendingQuery,
  ): Promise<SpendingReport> {
    return this.spending.report(member.groupId, query);
  }
}
