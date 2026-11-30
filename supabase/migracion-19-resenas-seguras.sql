-- ==========================================================================
-- Migración 19 — Reseñas seguras (AUDITORIA-SEGURIDAD-2026-11.md, R1 y R2)
-- --------------------------------------------------------------------------
-- Antes cualquiera, con la clave pública, podía publicar al instante una
-- reseña (con un link propio que aparecía en la home) y repetirlo sin límite.
-- Ahora:
--   * toda reseña nueva entra OCULTA; la publicás vos desde el panel;
--   * el visitante no puede cargar link ni marcarla como publicada;
--   * largos máximos en la base (no solo en el formulario);
--   * tope anti-spam: máximo 10 reseñas nuevas por hora en total;
--   * las acciones de admin quedan atadas a TU UID, no a "cualquier logueado".
-- Cómo aplicarla: Supabase → SQL Editor → pegar todo → Run.
-- ==========================================================================
begin;

alter table public.reviews alter column is_published set default false;

drop policy if exists "cualquiera puede dejar una resena" on public.reviews;
create policy "cualquiera puede dejar una resena" on public.reviews
  for insert to anon, authenticated
  with check (
    is_published = false
    and coalesce(company_url, '') = ''
    and btrim(client_name) <> '' and char_length(client_name) <= 100
    and char_length(coalesce(project_name, '')) <= 100
    and char_length(btrim(comment)) between 2 and 1000
  );

drop policy if exists "admin ve todas las resenas" on public.reviews;
drop policy if exists "admin edita resenas" on public.reviews;
drop policy if exists "admin borra resenas" on public.reviews;
create policy "admin ve todas las resenas" on public.reviews
  for select to authenticated
  using (auth.uid() = '83feffc4-1e28-4428-9c2c-a97ecaf82f91'::uuid);
create policy "admin edita resenas" on public.reviews
  for update to authenticated
  using      (auth.uid() = '83feffc4-1e28-4428-9c2c-a97ecaf82f91'::uuid)
  with check (auth.uid() = '83feffc4-1e28-4428-9c2c-a97ecaf82f91'::uuid);
create policy "admin borra resenas" on public.reviews
  for delete to authenticated
  using (auth.uid() = '83feffc4-1e28-4428-9c2c-a97ecaf82f91'::uuid);

-- Tope anti-spam (las policies no pueden contar filas; un trigger sí).
create or replace function public.resenas_tope_por_hora()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reviews where created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Llegaron muchas reseñas seguidas. Probá de nuevo en un rato.';
  end if;
  return new;
end$$;
drop trigger if exists resenas_tope_por_hora on public.reviews;
create trigger resenas_tope_por_hora before insert on public.reviews
  for each row execute function public.resenas_tope_por_hora();

commit;
