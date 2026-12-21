-- Cartas de futbolistas en la BBDD (proyecto Supabase andalar-projects). Lectura pública, edición solo para lj_editores.
create table if not exists public.lj_editores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.lj_editores is 'Usuarios que pueden editar las cartas de futbolistas del juego LALIGA digital';

create table if not exists public.lj_jugadores (
  mazo text not null,
  id text not null,
  ord int not null,
  club text not null,
  name text not null,
  shirt text not null,
  num int not null check (num between 0 and 99),
  pos text not null check (pos in ('POR','DEF','MED','DEL')),
  rar text not null check (rar in ('n','s','g')),
  price int not null check (price between 0 and 200),
  acts text[] not null check (array_length(acts,1) = 6 and acts <@ array['TP','AD','AM','PA','PF','PC','LD','CO','GP','PB','TR','PAR','GOL']),
  skill text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  primary key (mazo, id),
  constraint lj_def_sin_pase_atras check (pos <> 'DEF' or not ('PA' = any(acts)))
);
comment on table public.lj_jugadores is 'Cartas de futbolistas del juego LALIGA digital (una fila por carta y mazo). El juego las lee con la clave publicable; solo lj_editores puede modificarlas';

create or replace function public.lj_jugadores_toca() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;
drop trigger if exists lj_jugadores_toca on public.lj_jugadores;
create trigger lj_jugadores_toca before update on public.lj_jugadores for each row execute function public.lj_jugadores_toca();

alter table public.lj_jugadores enable row level security;
alter table public.lj_editores enable row level security;

create policy lj_jugadores_leer on public.lj_jugadores for select to anon, authenticated using (true);
create policy lj_jugadores_editar on public.lj_jugadores for update to authenticated
  using (exists (select 1 from public.lj_editores e where e.user_id = (select auth.uid())))
  with check (exists (select 1 from public.lj_editores e where e.user_id = (select auth.uid())));
create policy lj_editores_yo on public.lj_editores for select to authenticated using (user_id = (select auth.uid()));

grant select on public.lj_jugadores to anon, authenticated;
grant update (club, name, shirt, num, pos, rar, price, acts, skill) on public.lj_jugadores to authenticated;
grant select on public.lj_editores to authenticated;

-- Cuentas Andalar autorizadas a editar (Andres Alarcon y andalar.soft)
insert into public.lj_editores (user_id) values ('ef6bb5e8-4bc1-46be-8d35-c04c207f304b'), ('b80ec7ae-d63f-484f-acef-0c9c384d13ea') on conflict do nothing;
