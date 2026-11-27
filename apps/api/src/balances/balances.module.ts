import { Module } from '@nestjs/common';
import { BalancesController } from './balances.controller';
import { BalancesService } from './balances.service';
import { DebtSimplificationService } from './debt-simplification.service';

@Module({
  controllers: [BalancesController],
  providers: [BalancesService, DebtSimplificationService],
  exports: [BalancesService],
})
export class BalancesModule {}
