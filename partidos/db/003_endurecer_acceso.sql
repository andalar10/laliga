-- v1.4. Solo valen las sesiones abiertas con Google (no basta con tener Google vinculado a la cuenta),
-- los nombres no admiten relleno de espacios y el máximo de 20 personas aguanta entradas a la vez.

create or replace function public.pl_es_google() returns boolean
language sql stable security definer set search_path to '' as $$
  select coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb) @> '[{"method":"oauth"}]'::jsonb
    and exists (select 1 from auth.identities where user_id = (select auth.uid()) and provider = 'google');
$$;

-- Se suman a las políticas que ya hay: sin sesión de Google no se lee ni se toca nada, aunque la liga sea propia.
create policy pl_ligas_google on public.pl_ligas as restrictive for all to authenticated using ((select public.pl_es_google()));
create policy pl_miembros_google on public.pl_miembros as restrictive for all to authenticated using ((select public.pl_es_google()));
create policy pl_resultados_google on public.pl_resultados as restrictive for all to authenticated using ((select public.pl_es_google()));
grant execute on function public.pl_es_google() to authenticated; -- la usan las políticas; solo informa de la propia sesión

-- Las funciones con permisos propios se saltan las políticas: lo comprueban ellas.
create or replace function public.pl_es_miembro(p_liga uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select public.pl_es_google()
    and exists (select 1 from public.pl_miembros where liga_id = p_liga and user_id = (select auth.uid()));
$$;

create or replace function public.pl_personas(p_liga uuid) returns table (id uuid, nombre text, creador boolean)
language sql stable security definer set search_path to '' as $$
  select m.user_id, left(coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(u.email, '@', 1), 'Sin nombre'), 60), m.user_id = l.creador
  from public.pl_ligas l join public.pl_miembros m on m.liga_id = l.id join auth.users u on u.id = m.user_id
  where l.id = p_liga and l.creador = (select auth.uid()) and public.pl_es_google()
  order by m.unido_en;
$$;

-- pl_expulsar pasa por aquí, así que también queda cubierta.
create or replace function public.pl_cambiar_codigo(p_liga uuid) returns text
language plpgsql security definer set search_path to '' as $$
declare v_cod text;
begin
  if not public.pl_es_google() then raise exception 'sin_google'; end if;
  update public.pl_ligas set codigo = public.pl_codigo_nuevo() where id = p_liga and creador = (select auth.uid()) returning codigo into v_cod;
  if v_cod is null then raise exception 'sin_permiso'; end if;
  return v_cod;
end $$;

create or replace function public.pl_unirse(p_codigo text) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_id uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.pl_es_google() then raise exception 'sin_google'; end if;
  select id into v_id from public.pl_ligas where codigo = upper(btrim(p_codigo)) for update; -- de uno en uno por liga: el recuento es exacto
  if v_id is null then return null; end if;
  if not exists (select 1 from public.pl_miembros where liga_id = v_id and user_id = v_uid) then
    if (select count(*) from public.pl_miembros where liga_id = v_id) >= 20 then raise exception 'liga_llena'; end if;
    insert into public.pl_miembros (liga_id, user_id) values (v_id, v_uid) on conflict do nothing;
  end if;
  return v_id;
end $$;

-- El largo se mide con espacios incluidos: antes se recortaban al medir y cabían millones.
alter table public.pl_ligas add constraint pl_ligas_nombre_largo check (char_length(nombre) <= 40);

create or replace function public.pl_equipos_ok(e jsonb) returns boolean
language plpgsql immutable set search_path to '' as $$
declare x jsonb;
begin
  if e is null or jsonb_typeof(e) <> 'array' or jsonb_array_length(e) not in (4, 6) then return false; end if;
  for x in select * from jsonb_array_elements(e) loop
    if jsonb_typeof(x) <> 'object' or (select count(*) from jsonb_object_keys(x)) <> 2
      or jsonb_typeof(x -> 'n') is distinct from 'string' or char_length(x ->> 'n') > 20 or char_length(btrim(x ->> 'n')) < 1
      or jsonb_typeof(x -> 'c') is distinct from 'number' or (x ->> 'c') !~ '^[0-5]$' then return false; end if;
  end loop;
  return true;
end $$;
