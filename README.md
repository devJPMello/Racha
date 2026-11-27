# Racha

App para dividir contas em grupo. Cada pessoa lança o que pagou, o Racha calcula os saldos,
mostra quem deve para quem com o menor número de transferências e gera um **Pix copia e cola**
para quitar. O app só gera o código: não processa pagamentos.

> Projeto em desenvolvimento. A API e a aplicação web estão completas. Faltam o app mobile e o
> deploy.

| Grupos                                          | Nova despesa                                        | Saldos                                             |
| ----------------------------------------------- | --------------------------------------------------- | -------------------------------------------------- |
| ![Lista de grupos](docs/screenshots/grupos.jpg) | ![Divisão por partes](docs/screenshots/despesa.jpg) | ![Quem deve pra quem](docs/screenshots/saldos.jpg) |

| Pix                                         | Resumo de gastos                                     | Atividade                                             |
| ------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------- |
| ![QR Code do Pix](docs/screenshots/pix.jpg) | ![Gastos por categoria](docs/screenshots/resumo.jpg) | ![Feed de atividades](docs/screenshots/atividade.jpg) |

## Roteiro

- [x] **Fase 1:** monorepo, Docker Compose, Prisma e modelagem do banco
- [x] **Fase 2:** autenticação, grupos, convites e despesas
- [x] **Fase 3:** saldos, simplificação de dívidas e quitações
- [x] **Fase 4:** web com grupos, despesas, saldos e Pix
- [x] **Fase 5:** feed de atividades e resumo de gastos
- [ ] **Fase 6:** app mobile com notificações
- [ ] **Fase 7:** deploy

## Arquitetura

Linhas tracejadas indicam o que ainda será construído.

```mermaid
flowchart LR
  web["apps/web<br/>React + Vite"] --> api
  mobile["apps/mobile<br/>Expo"] -.-> api
  api["apps/api<br/>NestJS + Prisma"] --> db[("PostgreSQL")]
  shared["packages/shared<br/>schemas Zod e regras puras"] --> api
  shared --> web
  shared -.-> mobile
```

O `packages/shared` guarda os contratos da API em Zod: o mesmo schema valida a requisição, gera a
documentação OpenAPI e tipa os clientes. Regras sem dependência de banco, como a divisão de
despesas, a validação de chaves Pix e o gerador do Pix copia e cola, também ficam lá.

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

## Saldos

```
saldo = o que pagou − sua parte nas despesas + quitações pagas − quitações recebidas
```

Positivo é a receber, negativo é dívida, e a soma do grupo é sempre zero. Nada disso é
armazenado: o saldo é calculado das despesas e quitações não excluídas, em uma transação
`REPEATABLE READ`, para que uma gravação simultânea não desequilibre a leitura.

## Como as dívidas são simplificadas

Se Ana deve a Bruno e Bruno deve o mesmo a Carla, basta Ana pagar a Carla. A pergunta geral é:
**qual é o menor número de transferências que zera todos os saldos?**

### A ideia

Com `n` pessoas de saldo diferente de zero, `n − 1` transferências sempre bastam. Mas, se as
pessoas puderem ser separadas em grupos que somam zero **sozinhos**, cada grupo se resolve à
parte e economiza uma transferência:

```
mínimo de transferências = n − (maior número de grupos disjuntos que somam zero)
```

Exemplo com os saldos `−6, −5, +1, +3, +3, +4`:

| Estratégia                                    | Como resolve                    | Transferências |
| --------------------------------------------- | ------------------------------- | -------------- |
| Gulosa: maior devedor paga o maior credor     | mistura todo mundo              | **5**          |
| Exata: encontra os grupos antes de transferir | `{−6, +3, +3}` e `{−5, +1, +4}` | **4**          |

### O algoritmo

Encontrar o maior número de grupos é um problema **NP-difícil** (generaliza a soma de
subconjuntos). Como grupos de amigos são pequenos, o Racha resolve de forma exata em três passos
([`debt-simplification.service.ts`](apps/api/src/balances/debt-simplification.service.ts)):

1. **Pares opostos** (`+30` e `−30`) são pagos direto. Isso nunca piora o resultado e reduz o
   problema.
2. **Programação dinâmica sobre subconjuntos**, com até 16 pessoas restantes. Cada subconjunto é
   representado pelos bits de um número, e para cada um calcula-se:

   ```
   best[s] = max(best[s sem i], para cada i em s) + (soma[s] == 0 ? 1 : 0)
   ```

   Refazendo o caminho a partir do conjunto completo, cada ponto em que a soma zera fecha um
   grupo. Custo `O(n · 2ⁿ)`: cerca de 1 milhão de passos para 16 pessoas.

3. Dentro de cada grupo, o **guloso** usa exatamente `tamanho − 1` transferências.

Acima do limite, o guloso resolve todos de uma vez (no máximo `n − 1` transferências) e a
resposta da API informa `"strategy": "GREEDY"`. Os testes comparam o resultado com uma busca por
força bruta independente em 1.500 casos aleatórios.

## Quitações e Pix copia e cola

- Quem paga, quem recebe ou um admin registra a quitação. Ela pode ser parcial, nunca passa da
  dívida de quem paga nem do crédito de quem recebe, e pode ser desfeita.
- O Pix é um **QR Code estático** no padrão BR Code
  ([`br-code.ts`](packages/shared/src/br-code.ts)): uma sequência de campos
  `identificador + tamanho + valor`, encerrada por um CRC16 (polinômio `0x1021`, valor inicial
  `0xFFFF`) que cobre inclusive o cabeçalho `6304` do próprio campo.
- Nome e cidade vão sem acentos e cortados em 25 e 15 caracteres. O app do banco mostra o nome
  registrado para a chave.
- O gerador reproduz os exemplos publicados nos manuais do Banco Central.
- O Racha **só gera o texto**: não movimenta dinheiro nem confirma pagamentos. Depois de pagar,
  a quitação é registrada no app.
- Como o código revela a chave, só as pessoas envolvidas na transferência (ou um admin) o geram.

## Aplicação web

React 19, Vite, Tailwind, TanStack Query, React Hook Form, React Router e Recharts, sem
biblioteca de componentes. Pensada primeiro para o celular, com tema claro e escuro conforme o sistema.

- **Sessão.** O access token fica só em memória e o refresh token em um cookie `httpOnly`.
  A renovação acontece uma de cada vez, inclusive entre abas
  ([`session.ts`](apps/web/src/lib/api/session.ts)).
- **Mesmo endereço.** Em desenvolvimento, o Vite repassa `/api` para a API; o cookie funciona sem
  CORS.
- **Dinheiro nos formulários.** O que se digita vira centavos inteiros direto, e porcentagens
  viram pontos-base, sem passar por `float` ([`decimal.ts`](apps/web/src/lib/decimal.ts)).
- **Prévia da divisão** calculada pela mesma função que a API usa.
- **Conflitos.** Se outra pessoa alterou a despesa, a tela avisa e recarrega a versão atual.
- **Testes** com Testing Library e MSW: o app inteiro é renderizado e usado como no navegador, e
  uma chamada sem resposta simulada faz o teste falhar.

## Feed e resumo de gastos

- Cada ação grava o seu evento **na mesma transação**: não existe alteração sem registro. O evento
  guarda um retrato do momento (nomes e valores), e uma edição diz o que mudou.
- O resumo soma os gastos por categoria e por pessoa **no banco**, em um retrato consistente, com
  filtro por período. Quitações e despesas excluídas não contam.
- Os gráficos usam barras horizontais com cores validadas para daltonismo nos dois temas, e cada
  um tem a mesma informação em tabela. A biblioteca de gráficos só é baixada por quem abre o
  resumo.

## Segurança e consistência

- Senhas com **argon2id**. Login responde igual para senha errada e e-mail inexistente.
- **Access token** JWT de 15 minutos e **refresh token** opaco de 30 dias, guardado só como hash e
  trocado a cada uso. Se um token antigo reaparece, a sessão inteira é revogada (com 10 segundos
  de tolerância para duas abas renovando ao mesmo tempo).
- Na web o refresh token vai em cookie `httpOnly`; no mobile, no corpo da resposta.
- Limite de tentativas em cadastro, login e renovação.
- Quem não participa de um grupo recebe `404`, sem descobrir se ele existe.
- Convites vencem em 7 dias, podem ser revogados e não aparecem nos logs.
- Despesas, quitações e mudanças de membros acontecem em transação, com o grupo travado e a
  permissão conferida de novo dentro dela. A edição de despesa usa controle de versão: quem salvar
  por cima de uma alteração recebe `409`.
- Só é possível sair ou ser removido com saldo zero, e o grupo nunca fica sem admin enquanto tiver
  membros. Alterações no histórico que mudariam o saldo de quem já saiu são recusadas.
- Remover um membro revoga os convites do grupo, para que a pessoa não volte por um link antigo.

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
pnpm dev            # API e web juntas
```

- Aplicação web: <http://localhost:5173>
- Documentação interativa (Swagger): <http://localhost:3000/docs>
- Saúde da API: <http://localhost:3000/health>

O seed cria os grupos **Viagem Jalapão** e **Apê**, com os quatro tipos de divisão e uma
quitação em cada. Ele não altera dados que já existam. Para entrar,
use `ana@racha.test` (admin da viagem), `bruno@racha.test`, `carla@racha.test` ou
`diego@racha.test`, todas com a senha `racha-demo-123`.

## Scripts

| Comando          | O que faz                                  |
| ---------------- | ------------------------------------------ |
| `pnpm dev:api`   | Só a API                                   |
| `pnpm dev:web`   | Só a web                                   |
| `pnpm lint`      | ESLint com regras que usam os tipos        |
| `pnpm format`    | Formata o código com Prettier              |
| `pnpm typecheck` | Checagem de tipos em todos os pacotes      |
| `pnpm test`      | Testes unitários                           |
| `pnpm test:e2e`  | Testes e2e da API (precisa do banco no ar) |
| `pnpm build`     | Compila todos os pacotes                   |
| `pnpm db:seed`   | Cria os dados de demonstração              |
| `pnpm db:down`   | Para o banco                               |

Os commits seguem o padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/).
