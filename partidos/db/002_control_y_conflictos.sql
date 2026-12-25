-- v1.1. Los resultados se escriben solo con pl_anotar, que no deja pisar a ciegas lo que apuntó otra persona.
-- Quien crea la liga ve quién ha entrado, puede quitar a alguien y cambiar el código. Máximo de 30 ligas por cuenta.

drop policy pl_resultados_poner on public.pl_resultados;
drop policy pl_resultados_cambiar on public.pl_resultados;
drop policy pl_resultados_quitar on public.pl_resultados;
revoke insert, update, delete on public.pl_resultados from authenticated;

-- Código de 8 caracteres sin letras ni números que se confundan (40 bits al azar).
create function public.pl_codigo_nuevo() returns text
language plpgsql volatile set search_path to '' as $$
declare i int; v_cod text := ''; v_b bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
begin
  -- Los bytes 6 y 8 llevan bits fijos del formato uuid: no se usan.
  foreach i in array array[0, 1, 2, 3, 4, 5, 9, 10] loop
    v_cod := v_cod || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(v_b, i) % 32 + 1, 1);
  end loop;
  return v_cod;
end $$;

create or replace function public.pl_crear(p_nombre text, p_equipos jsonb) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_id uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.pl_es_google() then raise exception 'sin_google'; end if;
  perform pg_advisory_xact_lock(hashtext('pl_crear' || v_uid::text));
  if (select count(*) from public.pl_ligas where creador = v_uid) >= 30 then raise exception 'limite_ligas'; end if;
  insert into public.pl_ligas (codigo, nombre, equipos, creador)
    values (public.pl_codigo_nuevo(), btrim(p_nombre), p_equipos, v_uid) returning id into v_id;
  insert into public.pl_miembros (liga_id, user_id) values (v_id, v_uid);
  return v_id;
end $$;

-- Guarda (o borra, si p_gl y p_gv son null) solo si el servidor sigue teniendo lo que la persona vio (p_base_*).
-- Si no, no toca nada y devuelve lo que hay para que decida.
create function public.pl_anotar(p_liga uuid, p_partido int, p_gl int, p_gv int, p_base_gl int, p_base_gv int) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare a_gl int; a_gv int;
begin
  if not public.pl_es_miembro(p_liga) then raise exception 'sin_permiso'; end if;
  if (p_gl is null) <> (p_gv is null) then raise exception 'marcador_malo'; end if;
  perform 1 from public.pl_ligas where id = p_liga for update; -- de uno en uno por liga
  select gl, gv into a_gl, a_gv from public.pl_resultados where liga_id = p_liga and partido = p_partido;
  if (a_gl, a_gv) is not distinct from (p_gl, p_gv) then return '{"ok": true}'; end if;
  if (a_gl, a_gv) is distinct from (p_base_gl, p_base_gv) then return jsonb_build_object('ok', false, 'gl', a_gl, 'gv', a_gv); end if;
  if p_gl is null then delete from public.pl_resultados where liga_id = p_liga and partido = p_partido;
  else
    insert into public.pl_resultados (liga_id, partido, gl, gv) values (p_liga, p_partido, p_gl, p_gv)
      on conflict (liga_id, partido) do update set gl = excluded.gl, gv = excluded.gv;
  end if;
  return '{"ok": true}';
end $$;

-- Lo justo para preguntar antes de unirse con un enlace.
create function public.pl_ver_invitacion(p_codigo text) returns table (id uuid, nombre text, miembro boolean)
language sql stable security definer set search_path to '' as $$
  select l.id, l.nombre, public.pl_es_miembro(l.id) from public.pl_ligas l
  where l.codigo = upper(btrim(p_codigo)) and public.pl_es_google();
$$;

create function public.pl_personas(p_liga uuid) returns table (id uuid, nombre text, creador boolean)
language sql stable security definer set search_path to '' as $$
  select m.user_id, left(coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(u.email, '@', 1), 'Sin nombre'), 60), m.user_id = l.creador
  from public.pl_ligas l join public.pl_miembros m on m.liga_id = l.id join auth.users u on u.id = m.user_id
  where l.id = p_liga and l.creador = (select auth.uid())
  order by m.unido_en;
$$;

create function public.pl_cambiar_codigo(p_liga uuid) returns text
language plpgsql security definer set search_path to '' as $$
declare v_cod text;
begin
  update public.pl_ligas set codigo = public.pl_codigo_nuevo() where id = p_liga and creador = (select auth.uid()) returning codigo into v_cod;
  if v_cod is null then raise exception 'sin_permiso'; end if;
  return v_cod;
end $$;

-- Quitar a alguien cambia también el código: si no, podría volver a entrar con el mismo.
create function public.pl_expulsar(p_liga uuid, p_persona uuid) returns text
language plpgsql security definer set search_path to '' as $$
declare v_cod text;
begin
  if p_persona = (select auth.uid()) then raise exception 'sin_permiso'; end if;
  v_cod := public.pl_cambiar_codigo(p_liga);
  delete from public.pl_miembros where liga_id = p_liga and user_id = p_persona;
  return v_cod;
end $$;

revoke execute on function public.pl_codigo_nuevo(), public.pl_anotar(uuid, int, int, int, int, int), public.pl_ver_invitacion(text),
  public.pl_personas(uuid), public.pl_cambiar_codigo(uuid), public.pl_expulsar(uuid, uuid) from public, anon, authenticated;
grant execute on function public.pl_anotar(uuid, int, int, int, int, int), public.pl_ver_invitacion(text),
  public.pl_personas(uuid), public.pl_cambiar_codigo(uuid), public.pl_expulsar(uuid, uuid) to authenticated;
