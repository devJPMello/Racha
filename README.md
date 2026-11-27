# Racha

App para dividir contas em grupo. Cada pessoa lança o que pagou, o Racha calcula os saldos,
mostra quem deve para quem com o menor número de transferências e gera um **Pix copia e cola**
para quitar. O app só gera o código: não processa pagamentos.

> Projeto em desenvolvimento. Hoje estão prontos o monorepo, o banco de dados e a base da API.

## Roteiro

- [x] **Fase 1:** monorepo, Docker Compose, Prisma e modelagem do banco
- [ ] **Fase 2:** autenticação, grupos, convites e despesas
- [ ] **Fase 3:** saldos, simplificação de dívidas e quitações
- [ ] **Fase 4:** web com grupos, despesas, saldos e Pix
- [ ] **Fase 5:** feed de atividades e resumo de gastos
- [ ] **Fase 6:** app mobile com notificações
- [ ] **Fase 7:** deploy

## Arquitetura

Linhas tracejadas indicam o que ainda será construído.

```mermaid
flowchart LR
  web["apps/web<br/>React + Vite"] -.-> api
  mobile["apps/mobile<br/>Expo"] -.-> api
  api["apps/api<br/>NestJS + Prisma"] --> db[("PostgreSQL")]
  shared["packages/shared<br/>schemas Zod"] --> api
  shared -.-> web
  shared -.-> mobile
```

## Modelo de dados

```mermaid
erDiagram
  User ||--o{ RefreshToken : possui
  User ||--o{ GroupMember : participa
  Group ||--o{ GroupMember : tem
  Group ||--o{ GroupInvite : tem
  Group ||--o{ Expense : tem
  Group ||--o{ Settlement : tem
  Group ||--o{ Activity : registra
  GroupMember ||--o{ Expense : paga
  Expense ||--|{ ExpenseShare : "é dividida em"
  GroupMember ||--o{ ExpenseShare : deve
  GroupMember ||--o{ Settlement : "envia e recebe"
  GroupMember ||--o{ Activity : gera
```

Decisões principais (schema completo em
[`schema.prisma`](apps/api/prisma/schema.prisma)):

- **Dinheiro em centavos inteiros.** Nunca `float`.
- **Saldos não são armazenados.** São calculados a partir das despesas e quitações.
- **Integridade no banco.** Despesas e quitações referenciam o membro do grupo por uma chave
  composta `(id, groupId)`, então não há como apontar para alguém de outro grupo. Restrições
  `CHECK` recusam valores inválidos.
- **Histórico preservado.** Despesas e quitações usam _soft delete_, e sair de um grupo não apaga
  o que a pessoa lançou.

## Como rodar localmente

Pré-requisitos: Node.js 24.9 ou superior, pnpm 11 e Docker.

```bash
pnpm install                                   # instala, compila o shared e gera o Prisma Client
cp apps/api/.env.example apps/api/.env
pnpm db:up                                     # PostgreSQL em localhost:5442
pnpm db:migrate
pnpm dev:api
```

Confira em <http://localhost:3000/health>.

## Scripts

| Comando          | O que faz                                  |
| ---------------- | ------------------------------------------ |
| `pnpm lint`      | ESLint com regras que usam os tipos        |
| `pnpm format`    | Formata o código com Prettier              |
| `pnpm typecheck` | Checagem de tipos em todos os pacotes      |
| `pnpm test`      | Testes unitários                           |
| `pnpm test:e2e`  | Testes e2e da API (precisa do banco no ar) |
| `pnpm build`     | Compila todos os pacotes                   |
| `pnpm db:down`   | Para o banco                               |

Os commits seguem o padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/).
