import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: 'informe uma URL postgresql://',
  }),
  /** Chave que assina os tokens de acesso. Quem a conhece consegue se passar por qualquer usuário. */
  JWT_ACCESS_SECRET: z.string().min(32, 'use um segredo aleatório com pelo menos 32 caracteres'),
  /** Endereço da aplicação web: origem liberada no CORS e base dos links de convite. */
  WEB_URL: z
    .url({ protocol: /^https?$/, error: 'informe uma URL http(s)://' })
    .default('http://localhost:5173'),
  /** Envia notificações pelo serviço da Expo. Desligado, nada sai da API. */
  PUSH_ENABLED: z.stringbool({ error: 'use true ou false' }).default(false),
  /** Só é preciso se o projeto da Expo exigir autenticação para enviar. */
  EXPO_ACCESS_TOKEN: z.string().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export type Env = z.infer<typeof envSchema>;

/** Falha na inicialização, listando todas as variáveis inválidas sem expor seus valores. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Variáveis de ambiente inválidas:\n${problems}`);
  }

  return result.data;
}
