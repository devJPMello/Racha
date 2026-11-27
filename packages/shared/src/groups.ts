import { z } from 'zod';
import { groupRoleSchema } from './enums.js';
import { pageSchema } from './pagination.js';

const groupNameSchema = z.string().trim().min(1, 'Dê um nome ao grupo').max(80);
const groupDescriptionSchema = z.string().trim().max(280);

export const createGroupSchema = z.strictObject({
  name: groupNameSchema,
  description: groupDescriptionSchema.optional(),
});
export type CreateGroupInput = z.output<typeof createGroupSchema>;

export const updateGroupSchema = z
  .strictObject({
    name: groupNameSchema.optional(),
    /** `null` remove a descrição. */
    description: groupDescriptionSchema.nullable().optional(),
  })
  .refine(
    (input) => input.name !== undefined || input.description !== undefined,
    'Nada para atualizar',
  );
export type UpdateGroupInput = z.output<typeof updateGroupSchema>;

export const groupMemberSchema = z.strictObject({
  /** Id da participação no grupo. É ele que despesas e quitações referenciam. */
  id: z.uuid(),
  userId: z.uuid(),
  name: z.string(),
  role: groupRoleSchema,
  joinedAt: z.iso.datetime(),
  /** Preenchido para quem saiu; continua listado porque aparece no histórico. */
  leftAt: z.iso.datetime().nullable(),
  /** A chave em si não é listada. */
  hasPixKey: z.boolean(),
});
export type GroupMember = z.infer<typeof groupMemberSchema>;

export const changeRoleSchema = z.strictObject({ role: groupRoleSchema });
export type ChangeRoleInput = z.output<typeof changeRoleSchema>;

const groupFields = {
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  createdAt: z.iso.datetime(),
  /** Papel de quem fez a requisição. */
  role: groupRoleSchema,
};

export const groupSummarySchema = z.strictObject({
  ...groupFields,
  memberCount: z.int(),
  /** Saldo de quem fez a requisição. Positivo: tem a receber. Negativo: deve. */
  myBalanceCents: z.int(),
});
export type GroupSummary = z.infer<typeof groupSummarySchema>;

export const groupPageSchema = pageSchema(groupSummarySchema);

export const groupSchema = z.strictObject({
  ...groupFields,
  /** Participação de quem fez a requisição. */
  myMemberId: z.uuid(),
  /** Em ordem de entrada, a mesma usada para distribuir centavos que sobram. */
  members: z.array(groupMemberSchema),
});
export type Group = z.infer<typeof groupSchema>;
