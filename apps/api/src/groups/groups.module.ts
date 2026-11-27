import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { GroupsController } from './groups.controller';
import { GroupsService } from './groups.service';

@Module({
  imports: [ActivityModule],
  controllers: [GroupsController],
  providers: [GroupsService],
})
export class GroupsModule {}
