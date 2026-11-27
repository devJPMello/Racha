import { Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  apiErrorSchema,
  type CreateGroupInput,
  createGroupSchema,
  type Group,
  groupPageSchema,
  groupSchema,
  type GroupSummary,
  type Page,
  type PaginationQuery,
  paginationSchema,
  type UpdateGroupInput,
  updateGroupSchema,
} from '@racha/shared';
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator';
import type { GroupMember } from '../generated/prisma/client';
import { GroupsService } from './groups.service';
import { CurrentMember, GroupAdminOnly, GroupScoped } from './membership/decorators';

@ApiTags('groups')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('groups')
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Post()
  @ApiOperation({ summary: 'Cria um grupo, com você como admin' })
  @ApiCreatedResponse({ standardSchema: groupSchema })
  create(
    @CurrentUserId() userId: string,
    @Body({ schema: createGroupSchema }) input: CreateGroupInput,
  ): Promise<Group> {
    return this.groups.create(userId, input);
  }

  @Get()
  @ApiOperation({ summary: 'Lista os seus grupos' })
  @ApiOkResponse({ standardSchema: groupPageSchema })
  list(
    @CurrentUserId() userId: string,
    @Query({ schema: paginationSchema }) query: PaginationQuery,
  ): Promise<Page<GroupSummary>> {
    return this.groups.list(userId, query);
  }

  @Get(':groupId')
  @GroupScoped()
  @ApiOperation({ summary: 'Detalha o grupo e seus membros' })
  @ApiOkResponse({ standardSchema: groupSchema })
  get(@CurrentMember() member: GroupMember): Promise<Group> {
    return this.groups.get(member);
  }

  @Patch(':groupId')
  @GroupScoped()
  @GroupAdminOnly()
  @ApiOperation({ summary: 'Altera nome ou descrição' })
  @ApiOkResponse({ standardSchema: groupSchema })
  update(
    @CurrentMember() member: GroupMember,
    @Body({ schema: updateGroupSchema }) input: UpdateGroupInput,
  ): Promise<Group> {
    return this.groups.update(member, input);
  }
}
