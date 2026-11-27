import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { GroupsController } from './groups.controller';
import { GroupsService } from './groups.service';
import { GroupInvitesController } from './invites/group-invites.controller';
import { InvitesController } from './invites/invites.controller';
import { InvitesService } from './invites/invites.service';

@Module({
  imports: [ActivityModule],
  controllers: [GroupsController, GroupInvitesController, InvitesController],
  providers: [GroupsService, InvitesService],
})
export class GroupsModule {}
