import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  apiErrorSchema,
  type CreateExpenseInput,
  createExpenseSchema,
  type Expense,
  expensePageSchema,
  expenseSchema,
  type Page,
  type PaginationQuery,
  paginationSchema,
  type UpdateExpenseInput,
  updateExpenseSchema,
} from '@racha/shared';
import { z } from 'zod';
import type { GroupMember } from '../generated/prisma/client';
import { CurrentMember, GroupScoped } from '../groups/membership/decorators';
import { ExpensesService } from './expenses.service';

@ApiTags('expenses')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: apiErrorSchema })
@Controller('groups/:groupId/expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Post()
  @GroupScoped()
  @ApiOperation({ summary: 'Lança uma despesa' })
  @ApiCreatedResponse({
    standardSchema: expenseSchema,
    description: 'Criada agora, ou antes por um envio com o mesmo `clientRequestId`',
  })
  @ApiConflictResponse({
    standardSchema: apiErrorSchema,
    description: 'O `clientRequestId` já foi usado em outro pedido',
  })
  @ApiUnprocessableEntityResponse({
    standardSchema: apiErrorSchema,
    description: 'A divisão não fecha com o total ou há alguém de fora do grupo',
  })
  create(
    @CurrentMember() member: GroupMember,
    @Body({ schema: createExpenseSchema }) input: CreateExpenseInput,
  ): Promise<Expense> {
    return this.expenses.create(member, input);
  }

  @Get()
  @GroupScoped()
  @ApiOperation({ summary: 'Lista as despesas, das mais recentes para as mais antigas' })
  @ApiOkResponse({ standardSchema: expensePageSchema })
  list(
    @CurrentMember() member: GroupMember,
    @Query({ schema: paginationSchema }) query: PaginationQuery,
  ): Promise<Page<Expense>> {
    return this.expenses.list(member, query);
  }

  @Get(':expenseId')
  @GroupScoped()
  @ApiOperation({ summary: 'Detalha uma despesa' })
  @ApiOkResponse({ standardSchema: expenseSchema })
  get(
    @CurrentMember() member: GroupMember,
    @Param('expenseId', { schema: z.uuid() }) expenseId: string,
  ): Promise<Expense> {
    return this.expenses.get(member, expenseId);
  }

  @Put(':expenseId')
  @GroupScoped()
  @ApiOperation({ summary: 'Substitui uma despesa (quem lançou ou um admin)' })
  @ApiOkResponse({ standardSchema: expenseSchema })
  @ApiForbiddenResponse({ standardSchema: apiErrorSchema })
  @ApiConflictResponse({ standardSchema: apiErrorSchema, description: 'Versão desatualizada' })
  @ApiUnprocessableEntityResponse({ standardSchema: apiErrorSchema })
  update(
    @CurrentMember() member: GroupMember,
    @Param('expenseId', { schema: z.uuid() }) expenseId: string,
    @Body({ schema: updateExpenseSchema }) input: UpdateExpenseInput,
  ): Promise<Expense> {
    return this.expenses.update(member, expenseId, input);
  }

  @Delete(':expenseId')
  @GroupScoped()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui uma despesa (quem lançou ou um admin)' })
  @ApiNoContentResponse()
  @ApiForbiddenResponse({ standardSchema: apiErrorSchema })
  remove(
    @CurrentMember() member: GroupMember,
    @Param('expenseId', { schema: z.uuid() }) expenseId: string,
  ): Promise<void> {
    return this.expenses.remove(member, expenseId);
  }
}
