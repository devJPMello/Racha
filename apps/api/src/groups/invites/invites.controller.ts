import { Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  type AcceptedInvite,
  acceptedInviteSchema,
  apiErrorSchema,
  type InvitePreview,
  invitePreviewSchema,
  inviteTokenSchema,
} from '@racha/shared';
import { CurrentUserId } from '../../auth/decorators/current-user-id.decorator';
import { Public } from '../../auth/decorators/public.decorator';
import { InvitesService } from './invites.service';

@ApiTags('invites')
@ApiNotFoundResponse({ standardSchema: apiErrorSchema })
@Controller('invites/:token')
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Prévia do convite, antes de entrar ou criar conta' })
  @ApiOkResponse({ standardSchema: invitePreviewSchema })
  preview(@Param('token', { schema: inviteTokenSchema }) token: string): Promise<InvitePreview> {
    return this.invites.preview(token);
  }

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Entra no grupo do convite' })
  @ApiOkResponse({ standardSchema: acceptedInviteSchema })
  @ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
  accept(
    @CurrentUserId() userId: string,
    @Param('token', { schema: inviteTokenSchema }) token: string,
  ): Promise<AcceptedInvite> {
    return this.invites.accept(userId, token);
  }
}
