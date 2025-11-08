# Portal do Ambiente de Inovação – TCC

Sistema de gerenciamento de bolsas de estudo e eventos com controle de arquivos e listas de presença.

## Stack

- **Frontend**: Next.js 16 (App Router), TypeScript, Tailwind CSS
- **Backend**: Supabase (Auth, Postgres, Storage – free tier)
- **Database**: PostgreSQL via Supabase
- **Ferramentas**: PgAdmin (opcional)

## Arquitetura

### Entidades Principais

- **Bolsa**: Tipo de bolsa de estudo criada por administrador
- **Evento**: Pertence a uma Bolsa e contém arquivos e listas de presença
- **Arquivos do Evento**:
  - **Fotos**: Apenas imagens (JPG, PNG, WEBP)
  - **Lista de Presença**: Registro de participantes do evento
  - **Outros Arquivos**: Apenas PDFs

### Segurança

- **RLS (Row Level Security)** habilitado em todas as tabelas
- Usuários autenticados podem criar eventos e anexos nas Bolsas que têm acesso
-- Leitura controlada por políticas simplificadas de RLS

### Storage

- Bucket privado `event-files` no Supabase Storage
- Paths:
  - Fotos: `events/{event_id}/photos/{uuid}.{ext}`
  - PDFs: `events/{event_id}/pdfs/{uuid}.pdf`
- URLs assinadas para leitura (conteúdo privado por padrão)
- Validação de MIME types e limite de 10MB por arquivo

## Quick Start

1. **Instalar dependências**:
```bash
npm install
```

2. **Configurar variáveis de ambiente**:
Crie um arquivo `.env.local` com:
```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
DEFAULT_OWNER_USER_ID=00000000-0000-0000-0000-000000000000
```

### Autenticação com Clerk (novo)

Instale e configure o Clerk para login/registro.

1) Instalar dependências:
```
npm i @clerk/nextjs
```

2) Variáveis do Clerk no `.env.local`:
```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_xxx
CLERK_SECRET_KEY=sk_test_xxx
# Opcional: bootstrappa o primeiro admin (clerkId)
DEFAULT_ADMIN_CLERK_ID=user_XXXXXXXXXXXX
```

3) Configuração do Provider e rotas já incluídas:
- Provider em `app/layout.tsx`.
- Páginas: `app/sign-in/[[...sign-in]]/page.tsx` e `app/sign-up/[[...sign-up]]/page.tsx`.

4) Migração de schema (papéis e vínculos):
- Execute também o SQL em `supabase/schema_clerk.sql` no editor do Supabase.
- Isto cria `app_users` (users do sistema com papel `admin|bolsista`) e colunas:
  - `bolsas.owner_user_id` (opcional)
  - `events.responsible_user_id` (responsável por gerenciar o evento)

5) Papéis e permissões (servidor):
- Endpoints atualizados usam Clerk no servidor e fazem check de papel:
  - Criar bolsa: admin apenas (`POST /api/bolsas/create`), permite `ownerClerkId` opcional.
  - Editar bolsa: admin apenas (`PUT /api/bolsas/[id]/update`).
  - Criar evento: admin ou bolsista (se bolsista, vira responsável por padrão).
  - Editar evento: admin ou responsável do evento. Só admin pode trocar responsável.
  - Upload/arquivos e lista de presença: admin ou responsável do evento.
- Endpoint utilitário: `POST /api/admin/users/set-role` (admin) para promover/degradar usuários.

6) Ver status de sessão/role no client:
- `GET /api/me` retorna `{ authenticated, user: { clerkId, appUserId, role } }`.

3. **Aplicar schema do banco**:
Execute o SQL em `supabase/schema.sql` no editor SQL do Supabase.

4. **Criar bucket de storage**:
No Supabase Dashboard, crie o bucket `event-files` como **privado**.

5. **Rodar aplicação**:
```bash
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000)

Observações sobre autenticação simplificada
- Para evitar tela de login, a rota `POST /api/bolsas/create` usa `DEFAULT_OWNER_USER_ID` quando nenhum token de usuário é enviado. Defina `DEFAULT_OWNER_USER_ID` com o UUID do usuário "dono" padrão (pode ser qualquer UUID válido; não há FK).
- A listagem em `/admin/bolsas` usa `/api/bolsas/list` com service role para trazer todas as bolsas (independente de sessão).

## Estrutura de Rotas

- `/admin/bolsas` - Criar e listar bolsas
- `/bolsas/[bolsaId]` - Visualizar bolsa e criar/listar eventos

## Funcionalidades

- Criação de bolsas
- Criação de eventos associados a bolsas
- Upload de fotos (com thumbnails)
- Upload de PDFs
- Criação de listas de presença com contagem dinâmica
- Badge "Pessoas sensibilizadas" no card de evento

## Próximos Passos

- Testes manuais completos
- Implementação de limites de cota
- Monitoramento de uso de storage
- Melhorias de UX e validações adicionais
