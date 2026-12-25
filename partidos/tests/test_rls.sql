-- Prueba de permisos en un Postgres local vacío (nunca en el proyecto real):
--   psql -v ON_ERROR_STOP=1 -f tests/test_rls.sql
-- Imita lo justo de Supabase, aplica la migración y comprueba quién puede hacer qué.
create role anon; create role authenticated;
create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key);
create table auth.identities (user_id uuid, provider text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
\ir ../db/001_partidos.sql
insert into auth.users values ('00000000-0000-4000-8000-0000000000a1'), ('00000000-0000-4000-8000-0000000000a2'), ('00000000-0000-4000-8000-0000000000a3');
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
insert into public.pl_resultados select id, 0, 2, 1 from public.t;
insert into public.pl_resultados as r (liga_id, partido, gl, gv) select id, 0, 3, 1 from public.t
  on conflict (liga_id, partido) do update set liga_id = excluded.liga_id, partido = excluded.partido, gl = excluded.gl, gv = excluded.gv;
select filas('select 1 from public.pl_resultados where gl = 3', 1);
select filas('update public.pl_ligas set nombre = ''Otra''', 1);
select debe_fallar('insert into public.pl_resultados select id, 12, 0, 0 from public.t');
select debe_fallar('insert into public.pl_resultados select id, 1, -1, 0 from public.t');
select debe_fallar('select public.pl_crear(''x'', ''[{"n":"A","c":9}]'')');
select debe_fallar('update public.pl_ligas set creador = ''00000000-0000-4000-8000-0000000000a2''');
select debe_fallar('update public.pl_ligas set equipos = equipos || ''[{"n":"E","c":4},{"n":"F","c":5}]''');
select debe_fallar('insert into public.pl_miembros select id, ''00000000-0000-4000-8000-0000000000a2'' from public.t');
select filas('delete from public.pl_miembros', 0);
-- B no ve nada hasta que se une con el código
set app.uid = '00000000-0000-4000-8000-0000000000a2';
select filas('select 1 from public.pl_ligas', 0);
select filas('select 1 from public.pl_resultados', 0);
select filas('update public.pl_resultados set gl = 9', 0);
select debe_fallar('insert into public.pl_resultados select id, 1, 0, 0 from public.t');
select filas('select 1 where public.pl_unirse(''ZZZZZZZZ'') is null', 1);
select filas('select 1 from public.t where public.pl_unirse(lower(cod)) = id', 1);
insert into public.pl_resultados select id, 1, 0, 0 from public.t;
select filas('select 1 from public.pl_resultados', 2);
select filas('update public.pl_ligas set nombre = ''hack''', 0);
select filas('delete from public.pl_ligas', 0);
select filas('delete from public.pl_miembros', 1);
select filas('select 1 from public.pl_ligas', 0);
-- C no entró con Google
set app.uid = '00000000-0000-4000-8000-0000000000a3';
select debe_fallar('select public.pl_crear(''x'', ''[{"n":"A","c":0},{"n":"B","c":1},{"n":"C","c":2},{"n":"D","c":3}]'')');
select debe_fallar('select public.pl_unirse(cod) from public.t');
-- Sin sesión
set role anon; set app.uid = '';
select debe_fallar('select 1 from public.pl_ligas');
select debe_fallar('select public.pl_unirse(''ZZZZZZZZ'')');
select debe_fallar('select public.pl_es_miembro(null)');
-- A borra: desaparece todo
set role authenticated; set app.uid = '00000000-0000-4000-8000-0000000000a1';
select filas('delete from public.pl_ligas', 1);
reset role;
select filas('select 1 from public.pl_resultados', 0);
\echo TODO CORRECTO
