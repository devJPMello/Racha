import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { BalancesModule } from '../balances/balances.module';
import { GroupsController } from './groups.controller';
import { GroupsService } from './groups.service';
import { GroupInvitesController } from './invites/group-invites.controller';
import { InvitesController } from './invites/invites.controller';
import { InvitesService } from './invites/invites.service';
import { MembersController } from './members/members.controller';
import { MembersService } from './members/members.service';

@Module({
  imports: [ActivityModule, BalancesModule],
  controllers: [GroupsController, MembersController, GroupInvitesController, InvitesController],
  providers: [GroupsService, MembersService, InvitesService],
})
export class GroupsModule {}
