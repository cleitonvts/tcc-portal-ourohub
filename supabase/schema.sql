-- Extensions necessárias
create extension if not exists pgcrypto;

-- === Tables ===

create table if not exists public.bolsas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  created_by uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  bolsa_id uuid not null references public.bolsas(id) on delete cascade,
  title text not null,
  description text,
  event_date date not null,
  created_by uuid not null,
  created_at timestamptz not null default now()
);

-- Lista de presença (cabeçalho)
create table if not exists public.attendance_lists (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null,
  list_date date not null,
  total_people int not null check (total_people >= 0),
  created_by uuid not null,
  created_at timestamptz not null default now()
);

-- Pessoas na lista
create table if not exists public.attendance_people (
  id uuid primary key default gen_random_uuid(),
  attendance_list_id uuid not null references public.attendance_lists(id) on delete cascade,
  person_name text not null,
  created_at timestamptz not null default now()
);

-- Metadados de arquivos (para fotos e pdfs)
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  kind text not null check (kind in ('photo','pdf')), -- controla seção
  original_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10*1024*1024),
  storage_path text not null unique,
  created_by uuid not null,
  created_at timestamptz not null default now()
);

-- View auxiliar para "Pessoas sensibilizadas"
create or replace view public.event_people_count as
select e.id as event_id, coalesce(sum(al.total_people),0) as sensibilized_count
from public.events e
left join public.attendance_lists al on al.event_id = e.id
group by e.id;

-- === RLS ===

alter table public.bolsas enable row level security;
alter table public.events enable row level security;
alter table public.attendance_lists enable row level security;
alter table public.attendance_people enable row level security;
alter table public.files enable row level security;

-- Políticas simplificadas (sem visibilidade)
create policy "bolsas_select_all"
on public.bolsas for select
using (true);

create policy "bolsas_insert_auth"
on public.bolsas for insert
with check (created_by = auth.uid());

create policy "bolsas_update_owner"
on public.bolsas for update
using (created_by = auth.uid());

-- 2) Eventos pertencem a bolsas visíveis ao usuário
create policy "events_select_all"
on public.events for select
using (true);

create policy "events_insert_owner"
on public.events for insert
with check (
  created_by = auth.uid()
  and exists (select 1 from public.bolsas b where b.id = bolsa_id)
);

create policy "events_update_owner"
on public.events for update
using (created_by = auth.uid());

-- 3) Listas de presença
create policy "attendance_lists_select_all"
on public.attendance_lists for select
using (true);

create policy "attendance_lists_ins_upd_owner"
on public.attendance_lists for all
using (created_by = auth.uid())
with check (created_by = auth.uid());

-- 4) Pessoas da lista de presença
create policy "attendance_people_select_all"
on public.attendance_people for select
using (true);

create policy "attendance_people_cud_owner"
on public.attendance_people for all
using (
  exists (
    select 1 from public.attendance_lists al
    where al.id = attendance_list_id and al.created_by = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.attendance_lists al
    where al.id = attendance_list_id and al.created_by = auth.uid()
  )
);

-- 5) Arquivos (fotos/pdf) – somente criador pode inserir; leitura conforme acesso ao evento
create policy "files_select_all"
on public.files for select
using (true);

create policy "files_insert_owner"
on public.files for insert
with check (created_by = auth.uid());

create policy "files_update_delete_owner"
on public.files for update using (created_by = auth.uid());

create policy "files_delete_owner" on public.files for delete using (created_by = auth.uid());






