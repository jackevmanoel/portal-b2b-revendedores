# Portal B2B de Revendedores

Portal B2B para revendedores com preço diferenciado, prazo, frete, pedidos e painel administrativo.

## ▶ Demo online

**https://jackevmanoel.github.io/portal-b2b-revendedores/**

Abra e use, sem instalar nada. Acesso fictício já preenchido na tela de login:

| Perfil | Acesso fictício |
| --- | --- |
| Revendedor | CNPJ `11.111.111/0001-11`, responsável e telefone de demonstração, sem senha |
| Admin | CNPJ `22.222.222/0001-22`, senha `admin1234` |

A demo pública é estática (GitHub Pages): as mesmas regras de negócio da API rodam no navegador com dados fictícios, e carrinho e pedidos ficam salvos no seu navegador. Rodando localmente, o mesmo front fala com a API Node/Fastify de verdade (veja "Como rodar").

Projeto de portfólio com **dados 100% fictícios**. A marca Rota Livre, as empresas, os produtos, os preços, os percentuais e as pessoas foram criados para esta demonstração. O projeto é inspirado apenas no fluxo genérico de um portal B2B de revendedores, sem dado, marca, código, texto, layout específico ou regra confidencial de nenhuma empresa real.

| Home do revendedor | Pedido agrupado por categoria |
| --- | --- |
| ![Home do revendedor](docs/prints/home-desktop.png) | ![Pedido agrupado](docs/prints/pedido-desktop.png) |

| Catálogo mobile | Pagamento e entrega mobile |
| --- | --- |
| ![Catálogo mobile](docs/prints/catalogo-mobile.png) | ![Pagamento e entrega mobile](docs/prints/pagamento-mobile.png) |

## Problema

Revendedor B2B não compra pelo preço de vitrine. Cada empresa pode ter tabela própria, prazo negociado, pedido mínimo, frete e acompanhamento do pedido. Quando isso fica espalhado entre planilha, e-mail e mensagem, o pedido nasce com preço errado, prazo errado e retrabalho para o time interno.

## Solução entregue

- Login do revendedor demo por CNPJ, nome do responsável e telefone, sem senha; admin separado com senha e JWT
- Home com lançamento fictício, repetir último pedido, comprar de novo, categorias em cards e comunicados
- Catálogo com busca por nome, código ou categoria e abas de categoria
- Preço calculado **no servidor** pela tabela do revendedor e pela faixa de quantidade
- Carrinho lateral com estado vazio, quantidades editáveis e continuar comprando
- Pedido agrupado por categoria, com subtotal por grupo
- Pagamento à vista no Pix ou boleto em prazos, com desconto fictício mudando por condição e calculado no servidor
- Entrega por retirada, Correios, transportadora com frete a combinar ou entrega própria
- Observações livres, total de tabela, descontos, frete e total a pagar
- Menu com catálogo, pedidos, comunicados, materiais, documentação, minha conta e sair
- Navegação inferior mobile com Início, Catálogo, Pedidos e Conta, sem corte de rótulo
- Admin de pedidos com avanço de status e cancelamento
- Máquina de estados que bloqueia transição inválida no back-end
- Seed fictício com 12 revendedores, 40 produtos, 3 tabelas de preço e pedidos em vários status

## Telas

| Área | O que faz |
| --- | --- |
| Login | Revendedor por CNPJ, responsável e telefone; admin separado com senha |
| Home | Lançamento fictício, repetir pedido, comprar de novo, categorias e comunicados |
| Catálogo | Busca, abas de categoria, estoque, preço de tabela e preço do revendedor |
| Carrinho | Drawer lateral, estado vazio, quantidades e subtotal |
| Pedido | Itens agrupados por categoria, pagamento, entrega, observações e totais |
| Meus pedidos | Histórico, itens, condição comercial, total e status |
| Apoio | Comunicados, materiais e documentação fictícios |
| Minha conta | Empresa, responsável, consultor fictício, tabela e pedido mínimo |
| Admin | Pedidos recebidos, avanço de status e cancelamento |

## Stack

- React, TypeScript e Vite
- Node.js, TypeScript e Fastify
- PostgreSQL e Prisma
- JWT e bcrypt
- Zod para validação
- Vitest para preço, desconto por pagamento, frete por entrega, agrupamento e status
- Docker Compose para o PostgreSQL local
- GitHub Actions para testes e build

## Como rodar

Pré-requisito: Node.js 20 ou superior.

### Modo demo rápido, sem banco

Neste modo a API usa dados fictícios em memória. É o caminho mais curto para revisar o projeto.

```bash
npm install
npm run db:generate
npm run dev:api
```

Em outro terminal:

```bash
npm run dev:web
```

Abra `http://localhost:5173`.

### Com PostgreSQL

```bash
docker compose up -d
cp .env.example .env
npm install
npm run db:generate
npm run db:push
npm run db:seed
DATABASE_URL=postgresql://portal:portal@localhost:5432/portal_b2b?schema=public npm run dev:api
```

Em outro terminal:

```bash
npm run dev:web
```

## Contas de demonstração

Dados fictícios, apenas para avaliação local:

| Perfil | Acesso fictício |
| --- | --- |
| Revendedor | CNPJ `11.111.111/0001-11`, responsável e telefone de demonstração, sem senha |
| Admin | CNPJ `22.222.222/0001-22`, senha `admin1234` |

## Regras de negócio

### Preço

O front nunca decide o preço final. O servidor calcula nesta ordem:

1. Preço base do produto
2. Desconto da tabela do revendedor: Padrão 10%, Parceiro 18%, Estratégico 25%
3. Desconto por quantidade: 3% a partir de 10 unidades e 5% a partir de 25

Todos os valores trafegam em centavos para evitar erro de ponto flutuante.

### Pedido

- Pedido mínimo fictício de R$ 300,00 por revendedor, conferido após os descontos
- Desconto adicional fictício por pagamento: Pix 8%, boleto 30 dias 5%, boleto 30/60 dias 3% e boleto 30/60/90 dias 1%
- Entrega fictícia: retirada grátis; Correios R$ 34,90 e grátis a partir de R$ 1.200,00; entrega própria R$ 19,90 e grátis a partir de R$ 800,00; transportadora com frete a combinar fora do total
- O resumo mostra total de tabela, descontos acumulados, frete e total a pagar, todos recalculados no servidor na confirmação
- Status: Enviado, Aprovado, Separando, Faturado, Em entrega, Entregue e Cancelado
- Cancelamento permitido apenas antes da separação
- Transição inválida retorna erro no back-end e tem teste automatizado

## API

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/auth/reseller-lookup` | Identifica a empresa fictícia pelo CNPJ |
| `POST` | `/auth/reseller-login` | Login demo do revendedor por CNPJ, responsável e telefone |
| `POST` | `/auth/admin-login` | Login do admin com senha |
| `GET` | `/me` | Usuário e revendedor da sessão |
| `GET` | `/home` | Lançamento, categorias, comunicados e recompra |
| `GET` | `/content` | Comunicados, materiais e documentação fictícios |
| `GET` | `/products` | Catálogo com preço do revendedor |
| `GET` | `/cart` | Carrinho agrupado e precificado no servidor |
| `POST` | `/cart/items` | Define quantidade de um item |
| `POST` | `/cart/repeat-last` | Adiciona os itens do último pedido |
| `POST` | `/cart/buy-again` | Adiciona os produtos mais pedidos |
| `POST` | `/orders` | Confirma pedido com pagamento e entrega |
| `GET` | `/orders` | Pedidos do revendedor, ou todos para admin |
| `GET` | `/orders/:id` | Detalhe com controle de acesso |
| `GET` | `/admin/orders` | Pedidos com nome do revendedor |
| `PATCH` | `/admin/orders/:id/status` | Avança ou cancela pedido |

Exemplo:

```bash
curl -X POST http://localhost:3333/auth/reseller-login \
  -H "Content-Type: application/json" \
  -d '{"cnpj":"11.111.111/0001-11","contactName":"Ana Demonstração","contactPhone":"(11) 99999-0000"}' 
```

## Testes e build

```bash
npm run db:generate
npm test
npm run build
```

Os testes cobrem desconto por tabela, desconto por quantidade, desconto por condição de pagamento, total do pedido, frete por método de entrega, agrupamento por categoria e transições válidas e inválidas.

## Decisões técnicas

- **Monorepo simples com npm workspaces:** API e web separadas, sem ferramenta extra para revisar.
- **Contrato de repositório:** a API depende de uma interface `Store`. Sem `DATABASE_URL`, usa memória para demo rápida. Com `DATABASE_URL`, usa Prisma e PostgreSQL pelo mesmo contrato.
- **Dinheiro em centavos:** evita arredondamento inconsistente entre catálogo, carrinho e pedido.
- **Preço no servidor:** o cliente envia produto e quantidade, nunca preço.
- **Sem biblioteca de UI:** CSS próprio, mobile-first, cor sólida e foco visível.
- **Seed determinístico:** qualquer pessoa sobe o projeto e vê os mesmos dados fictícios.

## O que eu faria em produção

- Refresh token com rotação, revogação de sessão e limite de tentativas de login
- Reserva de estoque transacional ao aprovar o pedido
- Auditoria de preço, status e cadastro com usuário, data e valor anterior
- Frete por região, peso e transportadora, com adaptador de integração testável
- Fila para e-mail e webhook de status, com retentativa e registro de entrega
- Observabilidade com logs estruturados, métricas e alerta de erro
- Migrações versionadas do Prisma, backup e ambiente de homologação
- Testes de integração da API e teste ponta a ponta do fluxo de pedido

## Roadmap

- **Entregue:** fluxo completo do revendedor, pedido agrupado, pagamento e entrega simulados, áreas de apoio, admin de pedidos e seed
- **Próxima evolução:** tabelas de preço editáveis, reserva de estoque, auditoria e dashboard admin
- **Publicação:** demo online no GitHub Pages em https://jackevmanoel.github.io/portal-b2b-revendedores/

## Fora do escopo

Pagamento real, emissão de nota fiscal e integração real com ERP, transportadora ou bureau de crédito. Integrações futuras entram como adaptadores simulados e documentados, sem fingir integração real.
