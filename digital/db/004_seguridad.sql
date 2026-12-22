-- Permisos mínimos y límites de texto en las tablas del juego (v0.13). RLS sigue igual; esto es una segunda barrera.
revoke all on public.lj_jugadores, public.lj_editores from anon, authenticated;
grant select (mazo, id, ord, club, name, shirt, num, pos, rar, price, acts, skill) on public.lj_jugadores to anon, authenticated; -- updated_by y updated_at dejan de ser públicos
grant update (club, name, shirt, num, pos, rar, price, acts, skill) on public.lj_jugadores to authenticated;
grant select (user_id) on public.lj_editores to authenticated;
revoke execute on function public.lj_jugadores_toca() from public, anon, authenticated;

alter table public.lj_jugadores
  add constraint lj_textos check (
    length(name) between 1 and 40 and length(shirt) between 1 and 22 and length(skill) <= 200
    and club ~ '^[A-Z]{3}$' and (name || shirt || skill) !~ '[<>]');
