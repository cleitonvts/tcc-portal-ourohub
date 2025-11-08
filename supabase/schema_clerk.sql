-- Clerk integration: users and ownership fields
create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  clerk_id text not null unique,
  role text not null check (role in ('admin','bolsista')) default 'bolsista',
  created_at timestamptz not null default now()
);

-- Optional owner of a bolsa (who manages it)
alter table if exists public.bolsas
  add column if not exists owner_user_id uuid null references public.app_users(id) on delete set null;

-- Responsible user for an event (who can manage it)
alter table if exists public.events
  add column if not exists responsible_user_id uuid null references public.app_users(id) on delete set null;

