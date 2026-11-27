import { Body, Controller, Delete, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  apiErrorSchema,
  type ChangeRoleInput,
  changeRoleSchema,
  type GroupMember as GroupMemberDto,
  groupMemberSchema,
} from '@racha/shared';
import { z } from 'zod';
import type { GroupMember } from '../../generated/prisma/client';
import { CurrentMember, GroupAdminOnly, GroupScoped } from '../membership/decorators';
import { MembersService } from './members.service';

@ApiTags('members')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('groups/:groupId')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Post('leave')
  @GroupScoped()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Sai do grupo (exige saldo zero)' })
  @ApiNoContentResponse()
  @ApiConflictResponse({
    standardSchema: apiErrorSchema,
    description: 'Saldo diferente de zero ou último admin',
  })
  leave(@CurrentMember() member: GroupMember): Promise<void> {
    return this.members.leave(member);
  }

  @Delete('members/:memberId')
  @GroupScoped()
  @GroupAdminOnly()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove um membro com saldo zero e revoga os convites do grupo' })
  @ApiNoContentResponse()
  @ApiConflictResponse({ standardSchema: apiErrorSchema })
  remove(
    @CurrentMember() member: GroupMember,
    @Param('memberId', { schema: z.uuid() }) memberId: string,
  ): Promise<void> {
    return this.members.remove(member, memberId);
  }

  @Patch('members/:memberId')
  @GroupScoped()
  @GroupAdminOnly()
  @ApiOperation({ summary: 'Promove ou rebaixa um membro' })
  @ApiOkResponse({ standardSchema: groupMemberSchema })
  @ApiConflictResponse({ standardSchema: apiErrorSchema, description: 'Último admin' })
  changeRole(
    @CurrentMember() member: GroupMember,
    @Param('memberId', { schema: z.uuid() }) memberId: string,
    @Body({ schema: changeRoleSchema }) { role }: ChangeRoleInput,
  ): Promise<GroupMemberDto> {
    return this.members.changeRole(member, memberId, role);
  }
}
