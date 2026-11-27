import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  apiErrorSchema,
  type CreatedInvite,
  createdInviteSchema,
  type InviteList,
  inviteListSchema,
} from '@racha/shared';
import { z } from 'zod';
import type { GroupMember } from '../../generated/prisma/client';
import { CurrentMember, GroupScoped } from '../membership/decorators';
import { InvitesService } from './invites.service';

@ApiTags('invites')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('groups/:groupId/invites')
export class GroupInvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post()
  @GroupScoped()
  @ApiOperation({ summary: 'Gera um link de convite' })
  @ApiCreatedResponse({ standardSchema: createdInviteSchema })
  create(@CurrentMember() member: GroupMember): Promise<CreatedInvite> {
    return this.invites.create(member);
  }

  @Get()
  @GroupScoped()
  @ApiOperation({ summary: 'Lista os convites ativos' })
  @ApiOkResponse({ standardSchema: inviteListSchema })
  list(@CurrentMember() member: GroupMember): Promise<InviteList> {
    return this.invites.list(member);
  }

  @Delete(':inviteId')
  @GroupScoped()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoga um convite (quem criou ou um admin)' })
  @ApiNoContentResponse()
  @ApiForbiddenResponse({ standardSchema: apiErrorSchema })
  revoke(
    @CurrentMember() member: GroupMember,
    @Param('inviteId', { schema: z.uuid() }) inviteId: string,
  ): Promise<void> {
    return this.invites.revoke(member, inviteId);
  }
}
