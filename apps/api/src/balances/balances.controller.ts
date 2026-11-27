import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { apiErrorSchema, type GroupBalances, groupBalancesSchema } from '@racha/shared';
import type { GroupMember } from '../generated/prisma/client';
import { CurrentMember, GroupScoped } from '../groups/membership/decorators';
import { BalancesService } from './balances.service';

@ApiTags('balances')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('groups/:groupId/balances')
export class BalancesController {
  constructor(private readonly balances: BalancesService) {}

  @Get()
  @GroupScoped()
  @ApiOperation({ summary: 'Saldos dos membros e as transferências que quitam o grupo' })
  @ApiOkResponse({ standardSchema: groupBalancesSchema })
  get(@CurrentMember() member: GroupMember): Promise<GroupBalances> {
    return this.balances.get(member.groupId);
  }
}
