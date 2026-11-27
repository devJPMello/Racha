import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { BalancesModule } from '../balances/balances.module';
import { SettlementsController } from './settlements.controller';
import { SettlementsService } from './settlements.service';
import { TransferValidator } from './transfer-validator';

@Module({
  imports: [ActivityModule, BalancesModule],
  controllers: [SettlementsController],
  providers: [SettlementsService, TransferValidator],
})
export class SettlementsModule {}
