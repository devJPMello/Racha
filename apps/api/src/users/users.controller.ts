import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { apiErrorSchema, type User, userSchema } from '@racha/shared';
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Perfil do usuário autenticado' })
  @ApiOkResponse({ standardSchema: userSchema })
  me(@CurrentUserId() userId: string): Promise<User> {
    return this.users.getProfile(userId);
  }
}
