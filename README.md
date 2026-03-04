# FitApp

Aplicação mobile para personal trainers gerirem clientes, planos de treino e progresso corporal.

## Stack

- **Frontend**: React Native + Expo SDK 52 + Expo Router v4 + TypeScript
- **Styling**: NativeWind v4 (Tailwind CSS)
- **Backend**: Supabase (PostgreSQL + Auth + Storage + RLS)
- **Estado**: TanStack Query v5

## Pré-requisitos

- Node.js v20+
- Expo CLI (`npm install -g expo-cli`)
- Conta [Supabase](https://supabase.com)

## Setup

### 1. Instalar dependências

```bash
npm install
```

### 2. Variáveis de ambiente

```bash
cp .env.example .env.local
```

Preencher `.env.local` com as credenciais do teu projeto Supabase:

```
EXPO_PUBLIC_SUPABASE_URL=https://SEU_PROJETO.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sua_anon_key
```

### 3. Configurar base de dados

No SQL Editor do teu projeto Supabase, correr `supabase/schema.sql`.

Para aplicar as migrations via CLI:

```bash
brew install supabase/tap/supabase
supabase link --project-ref SEU_PROJECT_REF
supabase db push
```

### 4. Correr a aplicação

```bash
export PATH=~/node20/bin:$PATH
npx expo start
```

## Roles

| Role | Acesso |
|------|--------|
| `admin` | Gestão de exercícios + convites PT |
| `personal_trainer` | Gestão de clientes + planos de treino |
| `client` | Treino + registo de progresso |

O acesso é controlado por convite. Um admin convida PTs, e cada PT convida os seus clientes.

## Estrutura do Projeto

```
app/
  (admin)/       # Rotas do admin
  (auth)/        # Login / registo
  (client)/      # App do cliente
  (pt)/          # App do personal trainer
components/      # Componentes React Native reutilizáveis
hooks/           # Custom hooks (useAuth, useActiveWorkout, ...)
lib/             # Supabase client, query client
types/           # Tipos TypeScript (database.ts)
supabase/
  schema.sql     # Schema completo
  migrations/    # 18 migrations incrementais
```

## Desenvolvimento

Ver [CONTRIBUTING.md](CONTRIBUTING.md) para a estratégia de branches, commits e PRs.

## Ambientes

| Ambiente | Branch | Supabase |
|----------|--------|----------|
| Development | qualquer | projeto dev |
| Staging | `develop` | projeto staging |
| Production | `main` | projeto produção |
