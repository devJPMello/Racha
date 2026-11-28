import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { BalancesModule } from '../balances/balances.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';
import { SpendingController } from './spending.controller';
import { SpendingService } from './spending.service';

@Module({
  imports: [ActivityModule, BalancesModule, NotificationsModule],
  controllers: [ExpensesController, SpendingController],
  providers: [ExpensesService, SpendingService],
})
export class ExpensesModule {}
