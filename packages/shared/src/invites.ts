import { z } from 'zod';

export const INVITE_TTL_DAYS = 7;

export const inviteTokenSchema = z.string().min(1).max(100);

const TOKEN = '[A-Za-z0-9_-]{20,100}';
const IN_LINK = new RegExp(`/invite/(${TOKEN})(?:[/?#]|$)`);
const ALONE = new RegExp(`^${TOKEN}$`);

/** O token dentro do que alguém colou: o link inteiro ou só o código. `null` se não houver. */
export function inviteTokenFrom(text: string): string | null {
  const value = text.trim();
  return IN_LINK.exec(value)?.[1] ?? (ALONE.test(value) ? value : null);
}

/** Resposta da criação: a única vez em que o token e o link são revelados. */
export const createdInviteSchema = z.strictObject({
  id: z.uuid(),
  token: z.string(),
  url: z.url(),
  expiresAt: z.iso.datetime(),
});
export type CreatedInvite = z.infer<typeof createdInviteSchema>;

export const inviteSchema = z.strictObject({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  createdBy: z.strictObject({ memberId: z.uuid(), name: z.string() }),
  canRevoke: z.boolean(),
});
export type Invite = z.infer<typeof inviteSchema>;

export const inviteListSchema = z.strictObject({ items: z.array(inviteSchema) });
export type InviteList = z.infer<typeof inviteListSchema>;

/** O que alguém com o link vê antes de entrar. */
export const invitePreviewSchema = z.strictObject({
  group: z.strictObject({ name: z.string(), memberCount: z.int() }),
  invitedBy: z.string(),
  expiresAt: z.iso.datetime(),
});
export type InvitePreview = z.infer<typeof invitePreviewSchema>;

export const acceptedInviteSchema = z.strictObject({
  groupId: z.uuid(),
  memberId: z.uuid(),
});
export type AcceptedInvite = z.infer<typeof acceptedInviteSchema>;
