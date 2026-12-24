# ⚽ OSM Tactical Hub

[![Next.js](https://img.shields.io/badge/Next.js-15.5-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.19-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-00E599?logo=postgresql&logoColor=black)](https://neon.tech/)
[![Tests](https://img.shields.io/badge/Vitest-64%20passing-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![Release](https://img.shields.io/badge/release-v1.4.0-f59e0b)](https://github.com/gNKj9/osmtaticalhub/releases)

Aplicação web companion para **Online Soccer Manager (OSM)** construída com **Next.js (App Router)**, **Prisma** e **PostgreSQL (Neon)**, desenhada com a identidade visual **Broadcast Stadium**. Centraliza gestão de slots, contra-táticas auto-evolutivas, flip de mercado, planeamento de olheiro e alertas automáticos de treinos no Telegram.

---

## ✨ Funcionalidades Principais

### 🏟️ Gestão de Slots & Matchday (`/slots`)
* **Painel Multi-Slot:** acompanhamento de fundos do clube, médias por setor (`GR / DEF / MÉD / ATA`), agenda de jogos e importação de snapshots JSON do plantel.
* **Checklist de Preparação Pré-Jogo (*Matchday Readiness*):** 4 verificações críticas sincronizadas em base de dados (XI completo `11 + 7`, sem titulares à venda, especialistas revistos e Espião enviado) com destaque urgente nas últimas **2h30** antes da simulação e indicador opcional de **Bónus de Nacionalidade (6+)**.

### 🧠 Motor Tático Auto-Evolutivo (`/contra-taticas`)
* **Matriz Meta 2026/27 & Comparador Setor-a-Setor:** recomenda formação, estilo, instruções de linha, marcação, fora-de-jogo, desarme (ajustado ao rigor do árbitro) e sliders a partir do confronto real `GR / DEF / MÉD / ATA`.
* **Validador de Coerência Tática (Score 0–100):** audita combinações contraditórias em tempo real (ex.: *Homem-a-Homem + Fora-de-Jogo*, *Bloco de 5/6 Defesas ou Contra-Ataque + Fora-de-Jogo*, sliders fora da banda do estilo ou pressão alta sob árbitro rigoroso) e inclui um **Simulador Sandbox**.
* **Learning Loop (`MatchLog`):** agrega jogos concluídos por formação rival, diferencial de força e fator casa/fora, apresenta selos de confiança (**`Validado no teu Log`** vs. **`Heurística Meta`**) e promove automaticamente alternativas com melhor desempenho real (PPG com amostra `≥ 3`).
* **Pacotes de Meta (*Meta Packs*):** overrides persistentes por matchup (`TacticMetaOverride`) com **Exportação e Importação JSON** validada via **Zod**.

### 💰 Mercado & Olheiro (`/mercado`)
* **Lista de Transferências & Sweet Spot:** cálculo de margens líquidas, liquidez esperada e toggle de **Transfer Madness**.
* **Alerta de Preço Lento (*Empancamento*):** sinaliza jogadores acima de `12M€` listados demasiado perto do teto `2.5×` fora de eventos, com ajuste de 1 clique para o preço Sweet Spot.
* **Planeador de Reinvestimento & Scout Builder:** cruza fundos disponíveis, vendas ativas e défice por setor para projetar o orçamento e pré-preencher os filtros do Olheiro num clique.

### ⏱️ Treinos & Alertas Telegram (`/treinos`)
* **Gestão de Ciclos:** controlo dos 4 setores base + **5.º Treinador Universal** com percentagem de progresso e fila de rotação.
* **Notificações em Background:** endpoint `/api/trainings/cron` autenticado via `Bearer CRON_SECRET` para disparar alertas automáticos no **Telegram** mesmo com a aplicação fechada.

---

## 🛠️ Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Frontend** | Next.js 15.5 (App Router), React, TypeScript, Tailwind CSS (tema *Broadcast Stadium*, Barlow Condensed) |
| **Backend & Validação** | Next.js Route Handlers, Middleware de autenticação por PIN, Zod |
| **Base de Dados** | PostgreSQL (Neon) + Prisma ORM (`6.19`) |
| **Testes** | Vitest (`64` testes unitários em `8` ficheiros de teste) |
| **Automação & Deploy** | Vercel (auto-sync de schema em produção) + Telegram Bot API + Cron externo |

---

## 📂 Estrutura do Projeto

```text
├── prisma/
│   └── schema.prisma              # Modelos Slot, MatchLog, TransferTrade, Training*, TacticMetaOverride
├── src/
│   ├── middleware.ts              # Proteção global de rotas e APIs por PIN
│   ├── app/
│   │   ├── slots/                 # Gestão de clubes, Hero Matchday e importador JSON
│   │   ├── contra-taticas/        # Motor tático, comparador, Learning Loop e Meta Packs
│   │   ├── mercado/               # Transferências, empancamento, reinvestimento e Olheiro
│   │   ├── treinos/               # Ciclos, 5.º treinador, fila e config Telegram
│   │   └── api/                   # Endpoints REST protegidos + cron de treinos
│   ├── components/                # UI modular (market/, tactics/, training/, slots/)
│   └── lib/
│       ├── tactics-engine.ts      # Regras determinísticas, setor-a-setor e Coerência 0–100
│       ├── meta-analytics.ts      # Learning Loop e agregação de eficácia real
│       ├── meta-pack-schema.ts    # Schemas Zod de import/export de Meta Packs
│       ├── market-engine.ts       # Sweet Spot, empancamento e reinvestimento
│       ├── match-readiness.ts     # Prontidão pré-jogo e janela urgente < 2h30
│       └── __tests__/             # Suite de testes Vitest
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
Copia o ficheiro de exemplo e preenche as tuas credenciais:

```bash
cp .env.example .env
```

Principais variáveis usadas em desenvolvimento e produção (consulta `.env.example` para a lista completa de autenticação):

| Variável | Descrição |
| :--- | :--- |
| `DATABASE_URL` | Connection string *pooled* do PostgreSQL (runtime e `prisma generate`) |
| `DATABASE_URL_UNPOOLED` | Connection string direta/*unpooled* (`directUrl` para `prisma db push`) |
| `CRON_SECRET` | Segredo aleatório usado no header `Authorization: Bearer <CRON_SECRET>` do cron |
| `TELEGRAM_BOT_TOKEN` | Token do bot criado no `@BotFather` para alertas de treino |

### 4. Base de Dados e Arranque
```bash
npx prisma db push
npm run dev
```

A aplicação ficará disponível em `http://localhost:3000`.

---

## 🧪 Scripts & Testes

```bash
npm run dev      # Servidor de desenvolvimento
npm test         # Executa toda a suite Vitest (64 testes)
npm run lint     # Verificação ESLint
npm run build    # Gera Prisma Client e compila Next.js (salta db push localmente)
```

---

## ☁️ Deploy & Automação em Produção

### Sincronização Automática do Prisma na Vercel
O script `"build"` deteta automaticamente o ambiente da Vercel:
* **Local / Preview:** executa `prisma generate && next build` sem tocar na base de dados de produção.
* **Produção (`VERCEL_ENV="production"`):** executa `prisma db push --skip-generate` (sem `--accept-data-loss`, abortando o deploy em caso de alterações destrutivas) antes do `next build`.

### Cronjob Externo para Alertas de Treino
Configura um cronjob externo (ex.: `cron-job.org`) de **5 em 5 minutos**:
* **Endpoint:** `GET https://<teu-dominio>/api/trainings/cron`
* **Header:** `Authorization: Bearer <CRON_SECRET>`

---

## 🗺️ Histórico de Releases

* **`v1.1.0`** — Redesign completo para o tema *Broadcast Stadium*
* **`v1.2.0`** — Importador de snapshot JSON, 5.º Treinador Universal e Raio-X tático
* **`v1.3.0`** — Comparador Setor-a-Setor, Checklist Pré-Jogo, Planeador de Reinvestimento, Alerta de Empancamento e auto-sync Prisma na Vercel
* **`v1.4.0`** — Validador de Coerência Tática (0–100), Learning Loop auto-evolutivo, Pacotes de Meta (Zod JSON) e indicador de Bónus de Nacionalidade (6+)

---

## 📄 Licença

Projeto de uso pessoal e portfólio desenvolvido por **Guilherme Nogueira** (`@gNKj9`).
