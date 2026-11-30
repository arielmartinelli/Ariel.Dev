-- ==========================================================================
-- Migración 20 — Registro de auditoría (AUDITORIA-SEGURIDAD-2026-11.md, R7)
-- --------------------------------------------------------------------------
-- Pregunta 16 de la auditoría: «¿y si llevo 3 semanas adentro y tus logs no
-- dicen nada?». Desde ahora queda anotado QUIÉN cambió QUÉ y CUÁNDO en
-- clientes, pagos y reseñas, y el webhook de Mercado Pago deja una ALERTA
-- cada vez que rechaza algo sospechoso (firma inválida, monto que no
-- coincide, referencia cruzada).
--
-- Qué NO se guarda (a propósito):
--   * access_token: el registro no tiene que ser otra copia de las llaves.
--   * receipt_image / pdf_data: pesan hasta 2 MB cada uno.
--   * last_seen_at / view_count / updated_at: cambian cada vez que un cliente
--     abre su portal y llenarían el registro de ruido.
--
-- Cómo mirarlo (SQL Editor):
--   select * from audit_log order by creado desc limit 50;
--   select * from audit_log where accion = 'ALERTA' order by creado desc;
--
-- Cómo aplicarla: Supabase → SQL Editor → pegar todo → Run.
-- ==========================================================================
begin;

create table if not exists public.audit_log (
  id       bigint generated always as identity primary key,
  creado   timestamptz not null default now(),
  tabla    text not null,
  fila_id  text,
  accion   text not null,          -- INSERT | UPDATE | DELETE | ALERTA
  quien    uuid,                   -- auth.uid(); null = portal del cliente o servidor
  rol      text,                   -- anon (portal) | authenticated (vos) | service_role (webhook)
  cambios  jsonb                   -- solo los campos que cambiaron: {campo: [antes, despues]}
);
create index if not exists audit_log_creado_idx on public.audit_log (creado desc);
create index if not exists audit_log_accion_idx on public.audit_log (accion, creado desc);

alter table public.audit_log enable row level security;

-- Solo vos lo leés. Nadie escribe a mano: lo llenan los triggers y el
-- servidor (service_role, que no pasa por RLS). Nadie edita ni borra.
drop policy if exists "admin lee auditoria" on public.audit_log;
create policy "admin lee auditoria" on public.audit_log
  for select to authenticated
  using (auth.uid() = '83feffc4-1e28-4428-9c2c-a97ecaf82f91'::uuid);
revoke insert, update, delete, truncate on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

create or replace function public.auditar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  excluir  text[] := array['access_token','receipt_image','pdf_data','last_seen_at','view_count','updated_at'];
  v_antes  jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) else '{}'::jsonb end;
  v_despues jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) else '{}'::jsonb end;
  v_cambios jsonb := '{}'::jsonb;
  k text;
begin
  for k in select jsonb_object_keys(v_antes || v_despues) loop
    continue when k = any(excluir);
    if (v_antes -> k) is distinct from (v_despues -> k) then
      v_cambios := v_cambios || jsonb_build_object(k, jsonb_build_array(v_antes -> k, v_despues -> k));
    end if;
  end loop;

  -- Un UPDATE que solo tocó campos excluidos (ej.: el cliente abrió el
  -- portal) no se anota.
  if tg_op = 'UPDATE' and v_cambios = '{}'::jsonb then
    return null;
  end if;

  insert into public.audit_log (tabla, fila_id, accion, quien, rol, cambios)
  values (
    tg_table_name,
    coalesce(v_despues ->> 'id', v_antes ->> 'id'),
    tg_op,
    auth.uid(),
    coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), current_user),
    v_cambios
  );
  return null;
end$$;

revoke all on function public.auditar() from public, anon, authenticated;

drop trigger if exists auditar_clients  on public.clients;
drop trigger if exists auditar_payments on public.payments;
drop trigger if exists auditar_reviews  on public.reviews;
create trigger auditar_clients  after insert or update or delete on public.clients
  for each row execute function public.auditar();
create trigger auditar_payments after insert or update or delete on public.payments
  for each row execute function public.auditar();
create trigger auditar_reviews  after insert or update or delete on public.reviews
  for each row execute function public.auditar();

commit;
