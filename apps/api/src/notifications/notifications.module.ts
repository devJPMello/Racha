import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';
import { ExpoPushGateway } from './expo-push.gateway';
import { NotificationsService } from './notifications.service';
import { DisabledPushGateway, PushGateway } from './push-gateway';
import { ReceiptsService } from './receipts.service';

@Module({
  controllers: [DevicesController],
  providers: [
    DevicesService,
    NotificationsService,
    ReceiptsService,
    {
      provide: PushGateway,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        config.get('PUSH_ENABLED', { infer: true })
          ? new ExpoPushGateway({
              accessToken: config.get('EXPO_ACCESS_TOKEN', { infer: true }) || undefined,
            })
          : new DisabledPushGateway(),
    },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
