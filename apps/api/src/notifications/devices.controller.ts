import { Body, Controller, HttpCode, HttpStatus, Put } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { apiErrorSchema, type RegisterDeviceInput, registerDeviceSchema } from '@racha/shared';
import type { Session } from '../auth/access-token.service';
import { CurrentSession } from '../auth/decorators/current-session.decorator';
import { DevicesService } from './devices.service';

@ApiTags('notifications')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('notifications')
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Put('device')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Registra o aparelho desta sessão para receber notificações',
    description: 'As notificações param quando a sessão é encerrada ou expira.',
  })
  @ApiNoContentResponse()
  register(
    @CurrentSession() session: Session,
    @Body({ schema: registerDeviceSchema }) input: RegisterDeviceInput,
  ): Promise<void> {
    return this.devices.register(session, input);
  }
}
