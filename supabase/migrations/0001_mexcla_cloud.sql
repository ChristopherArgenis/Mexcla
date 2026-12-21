-- Mexcla: perfiles y partidas de jugadores con cuenta (Google).
-- Los jugadores sin cuenta no tocan la base: todo queda en el navegador.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (name in (
    'Chef Lupe','Chef Toño','Chef Mari','Chef Beto','Chef Chuy','Chef Rosy','Chef Paco','Chef Lety',
    'Chef Nacho','Chef Tere','Chef Memo','Chef Gaby','Chef Lalo','Chef Chela','Chef Quique','Chef Male',
    'Doña Cuca','Don Pancho','Doña Yola','Don Neto','Seño Cata','Profe Raúl','Güera','Flaco')),
  trophies jsonb not null default '{}'::jsonb check (jsonb_typeof(trophies) = 'object'),
  stats jsonb not null default '{}'::jsonb check (jsonb_typeof(stats) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saves (
  user_id uuid not null references auth.users on delete cascade,
  slot text not null default 'main' check (slot = 'main'),
  data jsonb not null check (pg_column_size(data) < 2000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);

alter table public.profiles enable row level security;
alter table public.saves enable row level security;

create policy "profiles: leer el propio" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: crear el propio" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles: editar el propio" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles: borrar el propio" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

create policy "saves: leer las propias" on public.saves for select to authenticated using ((select auth.uid()) = user_id);
create policy "saves: crear las propias" on public.saves for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saves: editar las propias" on public.saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "saves: borrar las propias" on public.saves for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger saves_touch before update on public.saves for each row execute function public.touch_updated_at();

revoke all on public.profiles, public.saves from anon;
grant select, insert, update, delete on public.profiles, public.saves to authenticated;
