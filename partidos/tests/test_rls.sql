-- Prueba de permisos en un Postgres local vacío (nunca en el proyecto real):
--   psql -v ON_ERROR_STOP=1 -f tests/test_rls.sql
-- Imita lo justo de Supabase, aplica la migración y comprueba quién puede hacer qué.
create role anon; create role authenticated;
create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create table auth.identities (user_id uuid, provider text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method', coalesce(nullif(current_setting('app.metodo', true), ''), 'oauth')))) $$;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
\ir ../db/001_partidos.sql
\ir ../db/002_control_y_conflictos.sql
\ir ../db/003_endurecer_acceso.sql
insert into auth.users values ('00000000-0000-4000-8000-0000000000a1', 'a@x.es', '{"full_name":"Ana"}'), ('00000000-0000-4000-8000-0000000000a2', 'beto@x.es', null), ('00000000-0000-4000-8000-0000000000a3', 'c@x.es', null);
insert into auth.identities values ('00000000-0000-4000-8000-0000000000a1', 'google'), ('00000000-0000-4000-8000-0000000000a2', 'google'), ('00000000-0000-4000-8000-0000000000a3', 'email');
create table public.t (id uuid, cod text); grant all on public.t to authenticated;

create function public.debe_fallar(q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok, rechazado: % (%)', q, sqlerrm; return; end;
  raise exception 'DEBÍA FALLAR: %', q;
end $$;
create function public.filas(q text, n int) returns void language plpgsql as $$
declare k int; begin execute q; get diagnostics k = row_count; if k <> n then raise exception '% filas en vez de %: %', k, n, q; end if; end $$;
grant execute on function public.debe_fallar(text), public.filas(text, int) to anon, authenticated;

set role authenticated;
-- A crea y apunta
set app.uid = '00000000-0000-4000-8000-0000000000a1';
insert into public.t select public.pl_crear('Prueba', '[{"n":"A","c":0},{"n":"B","c":1},{"n":"C","c":2},{"n":"D","c":3}]'), null;
update public.t set cod = (select codigo from public.pl_ligas);
select filas('select 1 from public.t where (public.pl_anotar(id, 0, 2, 1, null, null) ->> ''ok'')::boolean = true', 1);
select filas('select 1 from public.t where (public.pl_anotar(id, 0, 3, 1, 2, 1) ->> ''ok'')::boolean = true', 1);
-- Con una base vieja no pisa y devuelve lo que hay; repetir lo mismo no es un choque
select filas('select 1 from public.t where (public.pl_anotar(id, 0, 9, 9, 2, 1) ->> ''ok'')::boolean = false', 1);
select filas('select 1 from public.t where (public.pl_anotar(id, 0, 3, 1, 2, 1) ->> ''ok'')::boolean = true', 1);
select filas('select 1 from public.t where (public.pl_anotar(id, 0, null, null, null, null) ->> ''ok'')::boolean = false', 1);
select filas('select 1 from public.t where (public.pl_anotar(id, 5, 0, 0, null, null) ->> ''ok'')::boolean = true', 1);
select filas('select 1 from public.t where (public.pl_anotar(id, 5, null, null, 0, 0) ->> ''ok'')::boolean = true', 1);
select debe_fallar('insert into public.pl_resultados select id, 1, 0, 0 from public.t');
select debe_fallar('delete from public.pl_resultados');
select debe_fallar('update public.pl_resultados set gl = 9');
select debe_fallar('select public.pl_anotar(id, 1, 0, null, null, null) from public.t');
select filas('select 1 from public.pl_resultados where gl = 3', 1);
select filas('update public.pl_ligas set nombre = ''Otra''', 1);
select debe_fallar('select public.pl_anotar(id, 12, 0, 0, null, null) from public.t');
select debe_fallar('select public.pl_anotar(id, 1, -1, 0, null, null) from public.t');
select debe_fallar('select public.pl_crear(''x'', ''[{"n":"A","c":9}]'')');
select debe_fallar('update public.pl_ligas set creador = ''00000000-0000-4000-8000-0000000000a2''');
select debe_fallar('update public.pl_ligas set equipos = equipos || ''[{"n":"E","c":4},{"n":"F","c":5}]''');
select debe_fallar('insert into public.pl_miembros select id, ''00000000-0000-4000-8000-0000000000a2'' from public.t');
select filas('delete from public.pl_miembros', 0);
-- B no ve nada hasta que se une con el código
set app.uid = '00000000-0000-4000-8000-0000000000a2';
select filas('select 1 from public.pl_ligas', 0);
select filas('select 1 from public.pl_resultados', 0);
select debe_fallar('select public.pl_anotar(id, 1, 0, 0, null, null) from public.t');
select filas('select 1 from public.t, public.pl_ver_invitacion(cod) v where v.nombre = ''Otra'' and not v.miembro', 1);
select filas('select 1 where public.pl_unirse(''ZZZZZZZZ'') is null', 1);
select filas('select 1 from public.t where public.pl_unirse(lower(cod)) = id', 1);
select filas('select public.pl_anotar(id, 1, 0, 0, null, null) from public.t', 1);
select filas('select 1 from public.t, public.pl_personas(id)', 0);
select debe_fallar('select public.pl_cambiar_codigo(id) from public.t');
select debe_fallar('select public.pl_expulsar(id, ''00000000-0000-4000-8000-0000000000a1'') from public.t');
select filas('select 1 from public.pl_resultados', 2);
select filas('update public.pl_ligas set nombre = ''hack''', 0);
select filas('delete from public.pl_ligas', 0);
-- A lo ve por su nombre, lo quita y el código viejo deja de valer
set app.uid = '00000000-0000-4000-8000-0000000000a1';
select filas('select 1 from public.t, public.pl_personas(id) p where p.nombre in (''Ana'', ''beto'')', 2);
select debe_fallar('select public.pl_expulsar(id, ''00000000-0000-4000-8000-0000000000a1'') from public.t');
select filas('select public.pl_expulsar(id, ''00000000-0000-4000-8000-0000000000a2'') from public.t', 1);
set app.uid = '00000000-0000-4000-8000-0000000000a2';
select filas('select 1 from public.pl_ligas', 0);
select filas('select 1 from public.t where public.pl_unirse(cod) is null', 1);
-- Con el nuevo entra, y puede salirse
set app.uid = '00000000-0000-4000-8000-0000000000a1'; update public.t set cod = (select codigo from public.pl_ligas);
set app.uid = '00000000-0000-4000-8000-0000000000a2';
select filas('select 1 from public.t where public.pl_unirse(cod) = id', 1);
select filas('delete from public.pl_miembros', 1);
select filas('select 1 from public.pl_ligas', 0);
-- A con contraseña, aunque tenga Google vinculado: ni lee ni toca nada, ni siquiera lo suyo
set app.uid = '00000000-0000-4000-8000-0000000000a1'; set app.metodo = 'password';
select filas('select 1 from public.pl_ligas', 0);
select filas('select 1 from public.pl_miembros', 0);
select filas('select 1 from public.pl_resultados', 0);
select filas('update public.pl_ligas set nombre = ''x''', 0);
select filas('delete from public.pl_ligas', 0);
select filas('select 1 from public.t, public.pl_personas(id)', 0);
select filas('select 1 from public.t, public.pl_ver_invitacion(cod)', 0);
select debe_fallar('select public.pl_cambiar_codigo(id) from public.t');
select debe_fallar('select public.pl_expulsar(id, ''00000000-0000-4000-8000-0000000000a2'') from public.t');
select debe_fallar('select public.pl_anotar(id, 2, 0, 0, null, null) from public.t');
select debe_fallar('select public.pl_unirse(cod) from public.t');
select debe_fallar('select public.pl_crear(''x'', ''[{"n":"A","c":0},{"n":"B","c":1},{"n":"C","c":2},{"n":"D","c":3}]'')');
set app.metodo = '';
-- Los nombres no admiten relleno de espacios; los de largo máximo sí valen
select debe_fallar('update public.pl_ligas set nombre = ''x'' || repeat('' '', 40)');
select debe_fallar('update public.pl_ligas set equipos = jsonb_set(equipos, ''{0,n}'', to_jsonb(''A'' || repeat('' '', 20)))');
select filas('update public.pl_ligas set nombre = repeat(''x'', 40), equipos = jsonb_set(equipos, ''{0,n}'', to_jsonb(repeat(''A'', 20)))', 1);
-- C no entró con Google
set app.uid = '00000000-0000-4000-8000-0000000000a3';
select debe_fallar('select public.pl_crear(''x'', ''[{"n":"A","c":0},{"n":"B","c":1},{"n":"C","c":2},{"n":"D","c":3}]'')');
select debe_fallar('select public.pl_unirse(cod) from public.t');
select filas('select 1 from public.t, public.pl_ver_invitacion(cod)', 0);
-- Sin sesión
set role anon; set app.uid = '';
select debe_fallar('select 1 from public.pl_ligas');
select debe_fallar('select public.pl_unirse(''ZZZZZZZZ'')');
select debe_fallar('select public.pl_es_miembro(null)');
select debe_fallar('select public.pl_ver_invitacion(''ZZZZZZZZ'')');
-- A borra: desaparece todo
set role authenticated; set app.uid = '00000000-0000-4000-8000-0000000000a1';
select debe_fallar('select public.pl_crear(''L'' || g, ''[{"n":"A","c":0},{"n":"B","c":1},{"n":"C","c":2},{"n":"D","c":3}]'') from generate_series(1, 30) g');
select filas('delete from public.pl_ligas', 1);
reset role;
select filas('select 1 from public.pl_resultados', 0);
\echo TODO CORRECTO
