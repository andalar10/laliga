-- App «Partidos de liga» (calendario y clasificación del juego de mesa). Tablas pl_* en el proyecto compartido andalar-projects.
-- Acceso: solo cuentas de Google. Cada persona ve únicamente las ligas que ha creado o a las que se ha unido con su código.

-- Equipos: lista de 4 o 6 objetos {"n": nombre, "c": color 0-5}. El orden es el «Jugador 01…06» de la hoja.
create function public.pl_equipos_ok(e jsonb) returns boolean
language plpgsql immutable set search_path to '' as $$
declare x jsonb;
begin
  if e is null or jsonb_typeof(e) <> 'array' or jsonb_array_length(e) not in (4, 6) then return false; end if;
  for x in select * from jsonb_array_elements(e) loop
    if jsonb_typeof(x) <> 'object' or (select count(*) from jsonb_object_keys(x)) <> 2
      or jsonb_typeof(x -> 'n') is distinct from 'string' or char_length(btrim(x ->> 'n')) not between 1 and 20
      or jsonb_typeof(x -> 'c') is distinct from 'number' or (x ->> 'c') !~ '^[0-5]$' then return false; end if;
  end loop;
  return true;
end $$;

create table public.pl_ligas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^[A-HJ-NP-Z2-9]{8}$'),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 40),
  equipos jsonb not null check (public.pl_equipos_ok(equipos)),
  creador uuid not null references auth.users(id) on delete cascade,
  creado_en timestamptz not null default now()
);
create index pl_ligas_creador_idx on public.pl_ligas (creador);

create table public.pl_miembros (
  liga_id uuid not null references public.pl_ligas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  unido_en timestamptz not null default now(),
  primary key (liga_id, user_id)
);
create index pl_miembros_user_idx on public.pl_miembros (user_id);

-- Un partido sin fila está por jugar. «partido» es su posición en el calendario impreso (0-11 con 4 equipos, 0-29 con 6).
create table public.pl_resultados (
  liga_id uuid not null references public.pl_ligas(id) on delete cascade,
  partido smallint not null check (partido between 0 and 29),
  gl smallint not null check (gl between 0 and 99),
  gv smallint not null check (gv between 0 and 99),
  primary key (liga_id, partido)
);

create function public.pl_es_miembro(p_liga uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.pl_miembros where liga_id = p_liga and user_id = (select auth.uid()));
$$;

create function public.pl_es_google() returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from auth.identities where user_id = (select auth.uid()) and provider = 'google');
$$;

-- El número de equipos no cambia una vez creada la liga; un resultado no puede quedar fuera de su calendario.
create function public.pl_vigilar_liga() returns trigger
language plpgsql set search_path to '' as $$
begin
  if jsonb_array_length(new.equipos) <> jsonb_array_length(old.equipos) then raise exception 'equipos_fijos'; end if;
  return new;
end $$;
create trigger pl_vigilar_liga before update on public.pl_ligas for each row execute function public.pl_vigilar_liga();

create function public.pl_vigilar_resultado() returns trigger
language plpgsql set search_path to '' as $$
begin
  if new.partido >= 12 and (select jsonb_array_length(equipos) from public.pl_ligas where id = new.liga_id) = 4 then
    raise exception 'partido_inexistente';
  end if;
  return new;
end $$;
create trigger pl_vigilar_resultado before insert or update on public.pl_resultados for each row execute function public.pl_vigilar_resultado();

create function public.pl_crear(p_nombre text, p_equipos jsonb) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_id uuid; v_uid uuid := auth.uid(); v_cod text := ''; v_b bytea;
  c constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 símbolos
begin
  if v_uid is null or not public.pl_es_google() then raise exception 'sin_google'; end if;
  perform pg_advisory_xact_lock(hashtext('pl_crear' || v_uid::text));
  if (select count(*) from public.pl_ligas where creador = v_uid) >= 200 then raise exception 'limite_ligas'; end if;
  v_b := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex');
  -- Bytes 0-5 y 9-10: evita los que llevan bits fijos del formato uuid.
  for i in 0..5 loop v_cod := v_cod || substr(c, get_byte(v_b, i) % 32 + 1, 1); end loop;
  for i in 9..10 loop v_cod := v_cod || substr(c, get_byte(v_b, i) % 32 + 1, 1); end loop;
  insert into public.pl_ligas (codigo, nombre, equipos, creador) values (v_cod, btrim(p_nombre), p_equipos, v_uid) returning id into v_id;
  insert into public.pl_miembros (liga_id, user_id) values (v_id, v_uid);
  return v_id;
end $$;

create function public.pl_unirse(p_codigo text) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_id uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.pl_es_google() then raise exception 'sin_google'; end if;
  select id into v_id from public.pl_ligas where codigo = upper(btrim(p_codigo));
  if v_id is null then return null; end if;
  if not exists (select 1 from public.pl_miembros where liga_id = v_id and user_id = v_uid) then
    if (select count(*) from public.pl_miembros where liga_id = v_id) >= 20 then raise exception 'liga_llena'; end if;
    insert into public.pl_miembros (liga_id, user_id) values (v_id, v_uid) on conflict do nothing;
  end if;
  return v_id;
end $$;

alter table public.pl_ligas enable row level security;
alter table public.pl_miembros enable row level security;
alter table public.pl_resultados enable row level security;

create policy pl_ligas_ver on public.pl_ligas for select to authenticated using (public.pl_es_miembro(id));
create policy pl_ligas_editar on public.pl_ligas for update to authenticated
  using (creador = (select auth.uid())) with check (creador = (select auth.uid()));
create policy pl_ligas_borrar on public.pl_ligas for delete to authenticated using (creador = (select auth.uid()));
-- Quien se unió puede salirse; quien la creó la borra entera.
create policy pl_miembros_ver on public.pl_miembros for select to authenticated using (user_id = (select auth.uid()));
create policy pl_miembros_salir on public.pl_miembros for delete to authenticated
  using (user_id = (select auth.uid()) and not exists (select 1 from public.pl_ligas l where l.id = liga_id and l.creador = (select auth.uid())));
create policy pl_resultados_ver on public.pl_resultados for select to authenticated using (public.pl_es_miembro(liga_id));
create policy pl_resultados_poner on public.pl_resultados for insert to authenticated with check (public.pl_es_miembro(liga_id));
create policy pl_resultados_cambiar on public.pl_resultados for update to authenticated
  using (public.pl_es_miembro(liga_id)) with check (public.pl_es_miembro(liga_id));
create policy pl_resultados_quitar on public.pl_resultados for delete to authenticated using (public.pl_es_miembro(liga_id));

-- Permisos mínimos: crear y unirse solo con las funciones; de la liga solo se editan el nombre y los equipos.
revoke all on public.pl_ligas, public.pl_miembros, public.pl_resultados from public, anon, authenticated;
grant select, delete on public.pl_ligas, public.pl_miembros to authenticated;
grant update (nombre, equipos) on public.pl_ligas to authenticated;
grant select, insert, update, delete on public.pl_resultados to authenticated;
revoke execute on function public.pl_equipos_ok(jsonb), public.pl_es_miembro(uuid), public.pl_es_google(), public.pl_vigilar_liga(),
  public.pl_vigilar_resultado(), public.pl_crear(text, jsonb), public.pl_unirse(text) from public, anon, authenticated;
grant execute on function public.pl_equipos_ok(jsonb), public.pl_es_miembro(uuid), public.pl_crear(text, jsonb), public.pl_unirse(text) to authenticated;
