# Racha

App para dividir contas em grupo. Cada pessoa lança o que pagou, o Racha calcula os saldos,
mostra quem deve para quem com o menor número de transferências e gera um **Pix copia e cola**
para quitar. O app só gera o código: não processa pagamentos.

> Projeto em desenvolvimento. A API já cobre contas, grupos, convites e despesas. Saldos, Pix e
> as interfaces vêm nas próximas fases.

## Roteiro

- [x] **Fase 1:** monorepo, Docker Compose, Prisma e modelagem do banco
- [x] **Fase 2:** autenticação, grupos, convites e despesas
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
  shared["packages/shared<br/>schemas Zod e regras puras"] --> api
  shared -.-> web
  shared -.-> mobile
```

O `packages/shared` guarda os contratos da API em Zod: o mesmo schema valida a requisição, gera a
documentação OpenAPI e tipa os clientes. Regras sem dependência de banco, como a divisão de
despesas e a validação de chaves Pix, também ficam lá.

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

## Como a despesa é dividida

| Tipo           | O que se informa                 | Regra                              |
| -------------- | -------------------------------- | ---------------------------------- |
| Igual          | quem participa                   | todos com o mesmo peso             |
| Valores exatos | centavos de cada pessoa          | a soma precisa ser igual ao total  |
| Porcentagem    | pontos-base (33,33% = `3333`)    | a soma precisa ser exatamente 100% |
| Partes         | número de partes (ex.: 2 para 1) | proporcional às partes             |

Quase nunca a conta fecha em centavos inteiros. O Racha usa o **método do maior resto**, só com
aritmética inteira ([`split.ts`](packages/shared/src/split.ts)):

1. cada pessoa recebe a parte inteira de `total × peso ÷ soma dos pesos`;
2. os centavos que faltam vão, um a um, para quem teve o maior resto descartado;
3. em caso de empate, vence quem entrou primeiro no grupo.

| Exemplo               | Cotas exatas (centavos) | Resultado             |
| --------------------- | ----------------------- | --------------------- |
| R$ 100,00 entre 3     | 3333,33 cada            | 33,34 + 33,33 + 33,33 |
| R$ 1,00 em partes 2:1 | 66,67 e 33,33           | 0,67 + 0,33           |

A soma das partes é sempre igual ao total, ninguém se afasta um centavo ou mais da sua cota, e o
resultado não depende da ordem em que o cliente enviou os participantes.

## Segurança e consistência

- Senhas com **argon2id**. Login responde igual para senha errada e e-mail inexistente.
- **Access token** JWT de 15 minutos e **refresh token** opaco de 30 dias, guardado só como hash e
  trocado a cada uso. Se um token antigo reaparece, a sessão inteira é revogada (com 10 segundos
  de tolerância para duas abas renovando ao mesmo tempo).
- Na web o refresh token vai em cookie `httpOnly`; no mobile, no corpo da resposta.
- Limite de tentativas em cadastro, login e renovação.
- Quem não participa de um grupo recebe `404`, sem descobrir se ele existe.
- Convites vencem em 7 dias, podem ser revogados e não aparecem nos logs.
- Criar, editar e excluir despesas acontece em transação, com o grupo travado. A edição usa
  controle de versão: quem salvar por cima de uma alteração recebe `409`.

## Como rodar localmente

Pré-requisitos: Node.js 24.9 ou superior, pnpm 11 e Docker.

```bash
pnpm install                                   # instala, compila o shared e gera o Prisma Client
cp apps/api/.env.example apps/api/.env
```

Preencha `JWT_ACCESS_SECRET` no `apps/api/.env` com um valor aleatório:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Depois:

```bash
pnpm db:up          # PostgreSQL em localhost:5442
pnpm db:migrate
pnpm db:seed        # opcional: dados de demonstração
pnpm dev:api
```

- Documentação interativa (Swagger): <http://localhost:3000/docs>
- Saúde da API: <http://localhost:3000/health>

O seed cria os grupos **Viagem Jalapão** e **Apê**, com os quatro tipos de divisão. Para entrar,
use `ana@racha.test` (admin da viagem), `bruno@racha.test`, `carla@racha.test` ou
`diego@racha.test`, todas com a senha `racha-demo-123`.

## Scripts

| Comando          | O que faz                                  |
| ---------------- | ------------------------------------------ |
| `pnpm lint`      | ESLint com regras que usam os tipos        |
| `pnpm format`    | Formata o código com Prettier              |
| `pnpm typecheck` | Checagem de tipos em todos os pacotes      |
| `pnpm test`      | Testes unitários                           |
| `pnpm test:e2e`  | Testes e2e da API (precisa do banco no ar) |
| `pnpm build`     | Compila todos os pacotes                   |
| `pnpm db:seed`   | Cria os dados de demonstração              |
| `pnpm db:down`   | Para o banco                               |

Os commits seguem o padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/).
