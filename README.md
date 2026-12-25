# ⚽ OSM Tactical Hub

[![Next.js](https://img.shields.io/badge/Next.js-15.5-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.19-2D3748?logo=prisma&logoColor=white)](https://prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-00E599?logo=postgresql&logoColor=black)](https://neon.tech/)
[![Tests](https://img.shields.io/badge/Vitest-88%20passing-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![Release](https://img.shields.io/badge/release-v1.7.1-f59e0b)](https://github.com/gNKj9/osmtaticalhub/releases)

Aplicação web companion pessoal para **Online Soccer Manager (OSM)** construída com **Next.js (App Router)**, **TypeScript strict**, **Prisma** e **PostgreSQL (Neon)**, com identidade visual **Broadcast Stadium** mobile-first. Reúne gestão multi-slot, otimização matemática de plantel, motor de contra-táticas com coerência garantida e Learning Loop entre épocas, análise de mercado e automação de alertas de treino/pré-jogo no Telegram.

---

## ✨ Funcionalidades Principais

### 🏟️ Gestão de Slots & Matchday (`/slots`)
* **Painel Multi-Slot (até 4 clubes):** acompanhamento de fundos do clube, valor do plantel, médias reais por setor (`GR / DEF / MÉD / ATA`), nível de Relvado/Treinos, contagem decrescente para a simulação e importação de snapshots JSON.
* **Checklist de Preparação Pré-Jogo (*Matchday Readiness*):** 4 verificações críticas sincronizadas em base de dados (`XI 11+7`, `Sem Listados`, `Especialistas`, `Espião`) com destaque automático nas últimas **2h30** antes do jogo e indicador opcional de **Bónus de Nacionalidade (6+)**.

### 👥 Gestor de Plantel & Otimizador de XI (`/plantel`)
* **CRUD & Importação Rápida:** gestão do plantel por slot (`SquadPlayer`) com toggles inline (`Listado`, `Treino`, `Castigo`, `Lesão`) e importação em lote (`merge` ou `replace`) por texto colado (`Nome | Pos | Ata | Def | OVR | Idade | Nacionalidade`) ou JSON validado por Zod.
* **Otimizador Húngaro por Posições Verdes:** algoritmo exato de atribuição bipartida sobre as 17 formações suportadas, maximizando força efetiva com penalizações realistas de adaptação fora de posição, seleção dos 7 suplentes (`1 GR, 2 DEF, 2 MÉD, 2 ATA`) e deteção automática do **Bónus de Nacionalidade (6+)**.
* **Comparador de Formações & Especialistas:** comparação lado a lado de 2 a 4 formações candidatas (ex.: `4-3-3A` vs `4-3-3B` vs `4-5-1`), gerador automático de **Especialistas** (Capitão, Penáltis, Livres, Cantos com limite estrito de 2 funções/jogador e alertas para jogadores listados) e validação real da regra **`DEF > 20`** nos avançados.

### 🧠 Motor de Contra-Táticas & Learning Loop (`/contra-taticas`)
* **17 Formações & Coerência 100/100 Automática:** suporte nativo a todas as formações competitivas (incluindo `3-3-2-2`, `6-3-1A`, `5-4-1B`, `5-4-1A`, `5-2-3B`), clamps finais por banda de estilo (`Pelas Alas`, `Jogo de Passes`, `Contra-Ataque`), antídoto `3-4-3B` contra blocos de 5/6 defesas, proteção de risco contra `4-3-3A/B` fora de casa e notas contextuais (`DEF > 20` validado com `/plantel` + dica condicional de `Homem-a-Homem`).
* **Auto-carregamento & Simulador Sandbox:** pré-carregamento automático do próximo jogo `PENDING` (com notas setor-a-setor), **Validador de Coerência (0–100)** em tempo real e atalho direto para comparar o XI em `/plantel`.
* **Pacotes de Meta & Pack Competitivo Nogueira:** overrides persistentes (`TacticMetaOverride`) com **Import/Export JSON via Zod** e carregamento em 1 clique do **Pack Competitivo Nogueira (2025/26)** (17 regras higienizadas com Coerência 100/100).
* **Learning Loop Permanente entre Épocas (`onDelete: SetNull`):** os registos de `MatchLog` sobrevivem à eliminação de slots antigos (`slotId: null` + `clubNameSnapshot`), alimentando globalmente os badges de histórico por matchup nos cartões, a tabela de eficácia por formação/estilo, a matriz de disciplina por rigor de árbitro/desarme e o sinalizador determinístico de **Regras sob Revisão** (`≥ 2` derrotas ou `< 35%` vitórias em `≥ 3` jogos).

### 💰 Mercado, Alvos & Olheiro (`/mercado`)
* **Calculadora Sweet Spot & Tolerância `2.5×`:** margens líquidas por faixa de liquidez, modo **Transfer Madness**, margem realista de arredondamento do OSM na validação de listagem e alertas de **Preço Lento (*Empancamento*)** acima de `12M€`.
* **Comparador de Alvos:** avaliação simultânea de até 3 jogadores da Lista de Transferências com classificação automática de rácio (`Pechincha ≤ 1.35×` / `Justo ≤ 1.55×` / `Caro > 1.55×`), lucro projetado de flip e impacto real na média do setor do clube ativo.
* **Planeador de Reinvestimento & Scout Builder:** projeta orçamento (`caixa + vendas ativas`), identifica o setor deficitário e pré-preenche os filtros do Olheiro num clique.

### ⏱️ Treinos Zero Downtime & Alertas Telegram (`/treinos`)
* **5 Setores + Relógio de Corte:** acompanhamento em tempo real dos 4 setores base + **5.º Treinador Universal** com `%` de progresso, fila de rotação e **Relógio de Corte de Janela Segura** sincronizado com o modo de evento (`8h` / `4h` / `2h`) e o próximo jogo `PENDING`.
* **Cron Telegram em Background (`/api/trainings/cron`):** protegido por `Bearer CRON_SECRET`, dispara alertas automáticos quando um treino está a terminar/parado e um **alerta pré-jogo idempotente (T-15 min)** (`preMatchAlertSentAt`) sempre que existir algum item crítico em falta na Checklist Pré-Jogo.

---

## 🛠️ Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Frontend** | Next.js 15.5 (App Router), React 19, TypeScript strict (`noUncheckedIndexedAccess`), Tailwind CSS v4 (*Broadcast Stadium*, Barlow Condensed) |
| **Backend & Validação** | Next.js Route Handlers, Middleware de autenticação por PIN (Web Crypto HMAC-SHA256), Zod |
| **Base de Dados** | PostgreSQL (Neon) + Prisma ORM (`6.19`) |
| **Testes** | Vitest (`88` testes unitários em `11` ficheiros de teste) |
| **Automação & Deploy** | Vercel (auto-sync Prisma em produção) + Telegram Bot API + Cron externo |

---

## 📂 Estrutura do Projeto

```text
├── prisma/
│   └── schema.prisma                  # Slot, SquadPlayer, MatchLog (SetNull), TransferTrade, Training*, TacticMetaOverride
├── src/
│   ├── middleware.ts                  # Proteção global de rotas e APIs por PIN
│   ├── config/tactics-matrix.json     # Matriz calibrável das 17 formações
│   ├── app/
│   │   ├── slots/                     # Gestão de clubes, Hero Matchday, Checklist e importador JSON
│   │   ├── plantel/                   # Gestor de plantel, Comparador de XI e Especialistas
│   │   ├── contra-taticas/            # Motor tático, Coerência, Learning Loop, Match Log e Meta Packs
│   │   ├── mercado/                   # Calculadora Sweet Spot, Comparador de Alvos, Lista e Olheiro
│   │   ├── treinos/                   # 5 setores, Relógio de Corte, fila de rotação e config Telegram
│   │   └── api/                       # Endpoints REST protegidos + cron de treinos & pré-jogo
│   ├── components/                    # UI modular (layout/, slots/, squad/, tactics/, market/, training/)
│   └── lib/
│       ├── tactics-engine.ts          # Regras determinísticas, clamps 100/100, setor-a-setor e Coerência
│       ├── packs/competitivo-nogueira.ts # Pack Competitivo Nogueira (2025/26) validado por Zod
│       ├── learning-loop.ts           # Histórico por matchup, eficácia, disciplina e revisão de regras
│       ├── meta-analytics.ts          # Agregação de meta e auto-promoção por PPG
│       ├── squad-optimizer.ts         # Algoritmo húngaro, Especialistas, DEF > 20 e Relógio de Corte
│       ├── market-engine.ts           # Sweet Spot, empancamento, reinvestimento e Comparador de Alvos
│       ├── match-readiness.ts         # Checklist pré-jogo e seleção idempotente T-15 min
│       └── __tests__/                 # Suite Vitest (88 testes em 11 ficheiros)
└── package.json
```

---

## 🚀 Configuração Local

### 1. Pré-requisitos
* Node.js `20+`
* Base de dados PostgreSQL (recomendado: [Neon](https://neon.tech/))

### 2. Instalação
```bash
git clone https://github.com/gNKj9/osmtaticalhub.git
cd osmtaticalhub
npm install
```

### 3. Variáveis de Ambiente
Copia o ficheiro de exemplo e preenche as credenciais:

```bash
cp .env.example .env
```

| Variável | Descrição |
| :--- | :--- |
| `DATABASE_URL` | Connection string *pooled* do PostgreSQL (runtime e `prisma generate`) |
| `DATABASE_URL_UNPOOLED` | Connection string direta/*unpooled* (`directUrl` para `prisma db push`) |
| `APP_ACCESS_PIN` | PIN pessoal de acesso (opcional em desenvolvimento local; obrigatório em produção) |
| `AUTH_SECRET` | Segredo aleatório para assinatura HMAC-SHA256 do cookie de sessão |
| `CRON_SECRET` | Segredo usado no header `Authorization: Bearer <CRON_SECRET>` do cron |
| `TELEGRAM_BOT_TOKEN` | Token do bot criado no `@BotFather` para alertas de treino e pré-jogo |

### 4. Base de Dados e Arranque
```bash
npx prisma db push
npm run dev
```

A aplicação ficará disponível em `http://localhost:3000`.

---

## 🧪 Scripts & Testes

```bash
npm run dev          # Servidor de desenvolvimento
npm test             # Executa toda a suite Vitest (88 testes em 11 ficheiros)
npm run lint         # Verificação ESLint
npm run build        # Gera Prisma Client e compila Next.js (salta db push localmente)
npx prisma validate  # Valida integridade do schema Prisma
```

---

## ☁️ Deploy & Automação em Produção

### Sincronização Automática do Prisma na Vercel
O script `"build"` deteta o ambiente da Vercel:
* **Local / Preview:** executa `prisma generate && next build` sem tocar na base de dados de produção.
* **Produção (`VERCEL_ENV="production"`):** executa `prisma db push --skip-generate` (sem `--accept-data-loss`, abortando o deploy em alterações destrutivas) antes do `next build`.

### Cronjob Externo (Treinos + Alerta Pré-Jogo T-15m)
Configura um cronjob externo (ex.: `cron-job.org`) de **5 em 5 minutos**:
* **Endpoint:** `GET https://<teu-dominio>/api/trainings/cron`
* **Header:** `Authorization: Bearer <CRON_SECRET>`

---

## 🗺️ Histórico de Releases

* **`v1.1.0`** — Redesign visual *Broadcast Stadium*
* **`v1.2.0`** — Importador de snapshot JSON, 5.º Treinador Universal e Raio-X tático
* **`v1.3.0`** — Comparador Setor-a-Setor, Checklist Pré-Jogo, Planeador de Reinvestimento, Alerta de Empancamento e auto-sync Prisma na Vercel
* **`v1.4.0` – `v1.4.2`** — Validador de Coerência (0–100), Learning Loop inicial, Pacotes de Meta (Zod), auto-carregamento do próximo jogo `PENDING`, tolerância de arredondamento `2.5×` no mercado e clamps automáticos de coerência 100/100
* **`v1.5.0`** — Antídoto `3-4-3B` contra blocos de 5/6 defesas, proteção de `4-3-3A/B` fora de casa, notas contextuais (`DEF > 20` e `Homem-a-Homem`) e **Pack Competitivo Nogueira (2025/26)**
* **`v1.6.0`** — Suporte nativo `3-3-2-2`, fix mobile de árbitro em `390px`, Comparador de Alvos em `/mercado`, alerta pré-jogo Telegram (T-15m) e Learning Loop ativo (badges de histórico, eficácia formação/estilo, disciplina por árbitro e Regras sob Revisão)
* **`v1.7.0` – `v1.7.1`** — Gestor de Plantel (`/plantel`) com algoritmo húngaro de posições verdes, Especialistas automáticos, validação real `DEF > 20`, Relógio de Corte em `/treinos` e preservação permanente do `MatchLog` entre épocas (`onDelete: SetNull` + `clubNameSnapshot`)

---

## 📄 Licença

Projeto de uso pessoal e portfólio desenvolvido por **Guilherme Nogueira** (`@gNKj9`).
