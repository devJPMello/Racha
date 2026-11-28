import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { BalancesModule } from '../balances/balances.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PixController } from './pix.controller';
import { PixService } from './pix.service';
import { SettlementsController } from './settlements.controller';
import { SettlementsService } from './settlements.service';
import { TransferValidator } from './transfer-validator';

@Module({
  imports: [ActivityModule, BalancesModule, NotificationsModule],
  controllers: [SettlementsController, PixController],
  providers: [SettlementsService, PixService, TransferValidator],
})
export class SettlementsModule {}
