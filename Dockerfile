# Imagem de produção: a API servindo também a web. O app mobile não entra nela.

FROM node:24-slim AS base
# O Prisma precisa do OpenSSL para atualizar o banco.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS build
WORKDIR /repo
ENV HUSKY=0 \
  COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
  # Só parte do monorepo é instalada: o pnpm não deve completar o resto antes de rodar um script.
  pnpm_config_verify_deps_before_run=false
# A versão do pnpm é a do campo `packageManager`.
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter '@racha/api...' --filter '@racha/web...'
RUN pnpm codegen && pnpm --filter @racha/api --filter @racha/web build
# Só a API compilada e as dependências de produção dela.
RUN pnpm --filter @racha/api deploy --prod --legacy /out

FROM base AS runtime
WORKDIR /app
ENV NODE_ENV=production \
  WEB_DIST_PATH=/app/web \
  PORT=3000
COPY --from=build /out ./
COPY --from=build /repo/apps/web/dist ./web
USER node
EXPOSE 3000
# As migrations rodam antes de a API subir (o plano gratuito não tem etapa de pré-deploy).
# O `exec` entrega ao Node o sinal de encerramento.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/main.js"]
