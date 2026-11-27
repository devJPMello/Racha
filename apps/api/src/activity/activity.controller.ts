import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  type Activity,
  activityPageSchema,
  apiErrorSchema,
  type Page,
  type PaginationQuery,
  paginationSchema,
} from '@racha/shared';
import type { GroupMember } from '../generated/prisma/client';
import { CurrentMember, GroupScoped } from '../groups/membership/decorators';
import { ActivityFeedService } from './activity-feed.service';

@ApiTags('activity')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('groups/:groupId/activity')
export class ActivityController {
  constructor(private readonly feed: ActivityFeedService) {}

  @Get()
  @GroupScoped()
  @ApiOperation({ summary: 'O que aconteceu no grupo, do mais recente ao mais antigo' })
  @ApiOkResponse({ standardSchema: activityPageSchema })
  list(
    @CurrentMember() member: GroupMember,
    @Query({ schema: paginationSchema }) query: PaginationQuery,
  ): Promise<Page<Activity>> {
    return this.feed.list(member.groupId, query);
  }
}
