# Racha

App para dividir contas em grupo. Cada pessoa lança o que pagou, o Racha calcula os saldos,
mostra quem deve para quem com o menor número de transferências e gera um **Pix copia e cola**
para quitar. O app só gera o código: não processa pagamentos.

**No ar:** <https://racha-b1d0.onrender.com> · [documentação da API](https://racha-b1d0.onrender.com/docs).
A hospedagem é gratuita: depois de um tempo parado, o primeiro acesso leva cerca de 1 minuto.

> A API, a web e o app mobile estão completos. As notificações do app ainda não foram validadas em
> um _development build_.

| Quem deve pra quem                                            | Resumo de gastos                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------- |
| ![Saldos e pagamentos sugeridos](docs/screenshots/saldos.jpg) | ![Gastos por categoria e pessoa](docs/screenshots/resumo.jpg) |

| Despesas                                            | Nova despesa                                        |
| --------------------------------------------------- | --------------------------------------------------- |
| ![Lista de despesas](docs/screenshots/despesas.jpg) | ![Divisão por partes](docs/screenshots/despesa.jpg) |

A mesma web no celular, com o tema escuro:

| Grupos                                          | Pix                                         | Atividade                                             |
| ----------------------------------------------- | ------------------------------------------- | ----------------------------------------------------- |
| ![Lista de grupos](docs/screenshots/grupos.jpg) | ![QR Code do Pix](docs/screenshots/pix.jpg) | ![Feed de atividades](docs/screenshots/atividade.jpg) |

## Roteiro

- [x] **Fase 1:** monorepo, Docker Compose, Prisma e modelagem do banco
- [x] **Fase 2:** autenticação, grupos, convites e despesas
- [x] **Fase 3:** saldos, simplificação de dívidas e quitações
- [x] **Fase 4:** web com grupos, despesas, saldos e Pix
- [x] **Fase 5:** feed de atividades e resumo de gastos
- [ ] **Fase 6:** app mobile com notificações (falta validar o envio em um aparelho)
- [x] **Fase 7:** deploy da API e da web

## Arquitetura

```mermaid
flowchart LR
  web["apps/web<br/>React + Vite"] --> api
  mobile["apps/mobile<br/>React Native + Expo"] --> api
  api["apps/api<br/>NestJS + Prisma"] --> db[("PostgreSQL")]
  api -. notificações .-> push["Expo Push<br/>FCM / APNs"]
  push -.-> mobile
  shared["packages/shared<br/>schemas Zod e regras puras"] --> api
  shared --> web
  shared --> mobile
```

O `packages/shared` guarda os contratos da API em Zod: o mesmo schema valida a requisição, gera a
documentação OpenAPI e tipa os clientes. Regras sem dependência de banco, como a divisão de
despesas, a validação de chaves Pix e o gerador do Pix copia e cola, também ficam lá.

## Modelo de dados

```mermaid
erDiagram
  User ||--o{ RefreshToken : possui
  User ||--o{ PushDevice : "recebe avisos em"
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
biblioteca de componentes. Pensada primeiro para o celular, com as abas do grupo na base da tela;
em telas largas, os grupos e as suas telas passam para uma barra lateral e o conteúdo se divide em
colunas. Tema claro e escuro conforme o sistema.

- **Sessão.** O access token fica só em memória e o refresh token em um cookie `httpOnly`.
  A renovação acontece uma de cada vez, inclusive entre abas
  ([`session.ts`](apps/web/src/lib/api/session.ts)).
- **Mesmo endereço.** Em desenvolvimento, o Vite repassa `/api` para a API; o cookie funciona sem
  CORS.
- **Dinheiro nos formulários.** O que se digita vira centavos inteiros direto, e porcentagens
  viram pontos-base, sem passar por `float`
  ([`money-input.ts`](packages/shared/src/money-input.ts) e
  [`hundredths.ts`](packages/shared/src/hundredths.ts)).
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

## Uma identidade, duas interfaces

Web e app usam a mesma paleta, os mesmos ícones por categoria, a mesma cor de avatar por pessoa e
a mesma lógica de telas, tudo no `shared`
([`theme.ts`](packages/shared/src/theme.ts)): formulário de despesa e prévia da divisão, perfil,
texto do feed e filtro por período. Cada interface só desenha.

- Os testes conferem o **contraste** de cada combinação de texto e fundo, nos temas claro e escuro,
  e que a folha de estilos da web continua igual à paleta.

## App mobile

React Native com Expo (SDK 58) e Expo Router. Faz **o mesmo que a web**: conta, grupos e convites,
despesas com os quatro tipos de divisão, saldos e Pix com QR Code, membros, resumo, atividade e
perfil. Avisa no celular quando alguém lança uma despesa.

| Grupo                                               | Lançamento rápido                                                | Despesa                                                    |
| --------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| ![Tela do grupo](docs/screenshots/mobile-grupo.jpg) | ![Lançamento de despesa](docs/screenshots/mobile-lancamento.jpg) | ![Divisão da despesa](docs/screenshots/mobile-despesa.jpg) |

- **Lançamento rápido.** O formulário abre no valor, com você pagando, a data de hoje e a divisão
  igual entre todos.
- **Convites.** O link abre a versão web; no app, é só colá-lo em _Tenho um convite_.
- **Sessão.** O refresh token fica no cofre do sistema (Keystore ou Keychain) e o access token só
  em memória. Sair exige conexão, porque é o servidor que revoga a sessão e para de avisar o
  aparelho.
- **Rede instável.** Toda requisição tem tempo limite, e tentar salvar de novo não duplica a
  despesa.
- **Links e avisos.** Um identificador vindo de fora só entra em uma chamada à API se for um UUID.
- **Testes** com Jest e Testing Library: as rotas de verdade são renderizadas e usadas, com a rede
  e os módulos nativos simulados.

## Notificações

| Quando               | Quem é avisado                                              |
| -------------------- | ----------------------------------------------------------- |
| Despesa lançada      | os membros ativos, menos quem lançou, cada um com sua parte |
| Pagamento registrado | quem pagou e quem recebeu, menos quem registrou             |
| Edição ou exclusão   | ninguém: ficam no feed do grupo                             |

- O envio acontece **depois** da transação e nunca derruba a requisição. Não há fila: um aviso se
  perde se a API parar naquele instante, e o feed continua completo
  ([`notifications.service.ts`](apps/api/src/notifications/notifications.service.ts)).
- Cada aparelho fica **preso à sessão** que o registrou. Sair, ter a sessão revogada ou passar 30
  dias sem abrir o app encerra os avisos, e quem entrar depois no mesmo aparelho passa a ser o
  destinatário.
- Os _tickets_ e _recibos_ da Expo servem para esquecer aparelhos que não existem mais.
- O nome do grupo, a descrição e o valor passam pelos servidores da Expo e do Google e podem
  aparecer na tela bloqueada.

## Segurança e consistência

- Senhas com **argon2id**. Login responde igual para senha errada e e-mail inexistente.
- **Access token** JWT de 15 minutos e **refresh token** opaco de 30 dias, guardado só como hash e
  trocado a cada uso. Se um token antigo reaparece, a sessão inteira é revogada (com 10 segundos
  de tolerância para duas abas renovando ao mesmo tempo).
- Na web o refresh token vai em cookie `httpOnly`; no mobile, no corpo da resposta.
- Limite de tentativas em cadastro, login e renovação.
- Quem não participa de um grupo recebe `404`, sem descobrir se ele existe.
- Convites vencem em 7 dias, podem ser revogados e não aparecem nos logs.
- Lançar uma despesa é **idempotente**: o cliente manda um identificador do envio, e repeti-lo
  devolve a despesa já criada. O mesmo identificador com outros dados é recusado.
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

### App mobile

Precisa de um emulador Android ou de um celular. Com a API no ar:

```bash
pnpm dev:mobile
```

No emulador, o app procura a API em `http://10.0.2.2:3000`. Em um celular na mesma rede, copie
`apps/mobile/.env.example` para `apps/mobile/.env` e informe o IP do computador em
`EXPO_PUBLIC_API_URL`.

**Android 17:** no emulador com essa versão, o app não alcançou o endereço acima (provavelmente
pela restrição de acesso à rede local). Repasse a porta pelo `adb` e use o endereço do próprio
aparelho, com `EXPO_PUBLIC_API_URL=http://127.0.0.1:3000` no `apps/mobile/.env`:

```bash
adb reverse tcp:3000 tcp:3000   # repita depois de reiniciar o emulador
```

No Windows, o `adb` fica em `%LOCALAPPDATA%\Android\Sdk\platform-tools`. O mesmo comando vale
para um celular ligado por cabo USB.

O **Expo Go** (na versão do SDK 58) serve para usar o app, mas não recebe notificações no
Android. Para elas é preciso um _development build_ e contas próprias na Expo e no Firebase. Os
comandos abaixo rodam em `apps/mobile`:

1. Entre na sua conta e crie o projeto: `npx eas-cli@latest login` e `npx eas-cli@latest init`.
   Se o comando não conseguir gravar o id sozinho, copie-o para `expo.extra.eas.projectId` no
   `app.json`.
2. No Firebase, crie um projeto com um app Android de pacote `app.racha.mobile`, baixe o
   `google-services.json` e salve em `apps/mobile` (ele não vai para o Git).
3. Em _Contas de serviço_, gere uma chave privada e envie-a para a Expo com
   `npx eas-cli@latest credentials` (Android, chave do FCM V1). **Não coloque essa chave no
   repositório.**
4. Entregue o arquivo do Firebase ao build:
   `npx eas-cli@latest env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret --environment development`
5. Gere o app com `npx eas-cli@latest build --profile development --platform android` e instale o
   APK. O build é feito nos servidores da Expo.
6. Na API, defina `PUSH_ENABLED=true` no `apps/api/.env` e reinicie.

Só é preciso gerar o app de novo quando uma dependência nativa mudar.

## Publicação

Em produção há **um serviço só**: a API entrega também a web ([`Dockerfile`](Dockerfile)). Com
tudo no mesmo endereço, não há CORS, e o cookie de sessão `SameSite=Lax` funciona sem ajustes.

| Parte     | Onde                                                | Limites do plano gratuito                                   |
| --------- | --------------------------------------------------- | ----------------------------------------------------------- |
| API e web | [Render](https://render.com/docs/free), serviço web | dorme após 15 min sem acesso e leva cerca de 1 min a voltar |
| Banco     | [Neon](https://neon.com/docs/introduction/plans)    | 1 GB e 100 horas de computação por mês; não expira          |

O Postgres gratuito do Render não foi usado porque expira em 30 dias.

1. No Neon, crie um projeto com PostgreSQL 18 na região **US East (N. Virginia)** e copie o
   endereço de conexão **sem o _pooler_** (o nome do servidor não pode ter `-pooler`): a
   atualização do banco precisa de uma conexão direta.
2. No Render, escolha **New > Blueprint** e aponte para este repositório. O
   [`render.yaml`](render.yaml) descreve o serviço.
3. Informe o endereço do banco em `DATABASE_URL`. Ele contém a senha: fica só no painel. O
   `JWT_ACCESS_SECRET` é gerado pelo próprio Render.
4. Confira o `TRUST_PROXY`, de que depende o limite de tentativas por visitante. No log de uma
   requisição sua, o campo `ip` precisa ser o seu IP público. No Render o valor é `3`: o fim de
   `forwardedFor` traz o seu endereço, o da Cloudflare e um interno. Em outra hospedagem, conte
   de novo.

A cada push na `main`, o Render publica o commit **depois que a CI passa**. As _migrations_ rodam
quando o container inicia. O link de convite usa o endereço do próprio serviço; com um domínio
próprio, defina `WEB_URL`.

O site publicado começa vazio: o seed se recusa a rodar em produção, porque a senha de
demonstração está no código. O limite de tentativas e o envio de notificações vivem em memória, o
que basta para uma única instância.

Para testar a imagem na sua máquina, com o banco do `docker compose` no ar:

```bash
docker build -t racha .
docker run --rm -p 3200:3000 --network racha_default   -e DATABASE_URL=postgresql://racha:racha@postgres:5432/racha   -e JWT_ACCESS_SECRET=um-segredo-local-com-pelo-menos-32-caracteres   -e WEB_URL=http://localhost:3200 racha
```

## Scripts

| Comando           | O que faz                                  |
| ----------------- | ------------------------------------------ |
| `pnpm dev:api`    | Só a API                                   |
| `pnpm dev:web`    | Só a web                                   |
| `pnpm dev:mobile` | Servidor do app mobile (Expo)              |
| `pnpm lint`       | ESLint com regras que usam os tipos        |
| `pnpm format`     | Formata o código com Prettier              |
| `pnpm typecheck`  | Checagem de tipos em todos os pacotes      |
| `pnpm test`       | Testes unitários                           |
| `pnpm test:e2e`   | Testes e2e da API (precisa do banco no ar) |
| `pnpm build`      | Compila todos os pacotes                   |
| `pnpm db:seed`    | Cria os dados de demonstração              |
| `pnpm db:down`    | Para o banco                               |

Os commits seguem o padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/).
