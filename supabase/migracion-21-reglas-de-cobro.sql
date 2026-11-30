-- ==========================================================================
-- Migración 21 — Las reglas de cobro en UN solo lugar
-- --------------------------------------------------------------------------
-- Antes, dos preguntas de plata se respondían en varios lugares, cada uno
-- con su propia copia de la regla:
--
--   «¿Qué cobro toca pagar?» (el más viejo sin pagar de ese tipo)
--       · api/mp-crear-preferencia.js (en JavaScript)
--       · portal_subir_comprobante   (en SQL)
--
--   «¿Ya está todo pagado?» (y entonces el proyecto pasa a 'finalizado')
--       · el trigger avanzar_por_pago
--       · admin_cerrar_o_cobrar
--       · api/mp-webhook.js (que además cambiaba el estado por su cuenta)
--
-- Si un día cambiaba una regla (cuotas, extras, cómo se ordena) y una copia
-- quedaba vieja, el cliente veía un monto o un estado equivocado.
--
-- Ahora hay DOS funciones, y todo lo demás las llama:
--
--   cobro_a_pagar(cliente, tipo, bloquear) → { estado, pago }
--       estado = 'pendiente' (y viene el pago) | 'pagado' | 'inexistente'
--
--   todo_saldado(cliente) → true / false
--
-- Y el estado 'finalizado' lo pone SOLO la base (el trigger y el cierre del
-- panel). El webhook ya no lo toca: acredita el pago y el trigger hace el
-- resto. Es el mismo resultado que antes, con una sola fuente de verdad.
--
-- QUÉ NO CAMBIA: ningún monto, ningún mensaje ni ningún paso del flujo. Las
-- tres funciones de abajo son las de la migración 14 (las que están
-- corriendo) con la regla reemplazada por la llamada.
--
-- Cómo aplicarla: Supabase → SQL Editor → pegar todo → Run.
-- IMPORTANTE: correrla ANTES de publicar el código nuevo de /api, que ya
-- llama a cobro_a_pagar.
-- ==========================================================================
begin;

-- --------------------------------------------------------------------------
-- 1. ¿Ya está todo pagado?
-- --------------------------------------------------------------------------
create or replace function public.todo_saldado(p_client_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.payments
     where client_id = p_client_id and status <> 'pagado'
  );
$$;

revoke all on function public.todo_saldado(uuid) from public, anon;
grant execute on function public.todo_saldado(uuid) to authenticated, service_role;

-- --------------------------------------------------------------------------
-- 2. ¿Qué cobro toca pagar?
--    El más viejo de ese tipo que siga sin pagar. Con cuotas y extras puede
--    haber varias filas del mismo tipo: se paga siempre en orden, el cliente
--    nunca elige cuál. Con p_bloquear = true la fila queda bloqueada hasta
--    el final de la transacción (para que dos pedidos simultáneos no
--    agarren el mismo cobro).
-- --------------------------------------------------------------------------
create or replace function public.cobro_a_pagar(
  p_client_id uuid,
  p_kind      text,
  p_bloquear  boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pago public.payments%rowtype;
begin
  if p_bloquear then
    select * into v_pago from public.payments
     where client_id = p_client_id and kind = p_kind and status <> 'pagado'
     order by created_at
     limit 1
     for update;
  else
    select * into v_pago from public.payments
     where client_id = p_client_id and kind = p_kind and status <> 'pagado'
     order by created_at
     limit 1;
  end if;

  if found then
    return jsonb_build_object('estado', 'pendiente', 'pago', to_jsonb(v_pago) - 'receipt_image');
  end if;

  if exists (select 1 from public.payments
              where client_id = p_client_id and kind = p_kind and status = 'pagado') then
    return jsonb_build_object('estado', 'pagado');
  end if;

  return jsonb_build_object('estado', 'inexistente');
end$$;

-- Solo el servidor (service_role, desde /api) y las funciones de la base.
-- Ni el visitante ni tu sesión del panel la llaman directo.
revoke all on function public.cobro_a_pagar(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.cobro_a_pagar(uuid, text, boolean) to service_role;

-- --------------------------------------------------------------------------
-- 3. Trigger de pagos — igual que la migración 14, con todo_saldado()
-- --------------------------------------------------------------------------
create or replace function public.avanzar_por_pago()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estado text;
begin
  if new.status <> 'pagado' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'pagado' then return new; end if;

  select status into v_estado from public.clients where id = new.client_id;

  if v_estado = 'anticipo_pendiente'
     and new.kind in ('reserva', 'anticipo', 'total', 'cuota') then
    perform public.revisar_inicio(new.client_id);

  elsif v_estado = 'saldo_pendiente' and public.todo_saldado(new.client_id) then
    update public.clients set status = 'finalizado' where id = new.client_id;
  end if;

  return new;
end$$;

-- --------------------------------------------------------------------------
-- 4. Cierre desde el panel — igual que la migración 14, con todo_saldado()
-- --------------------------------------------------------------------------
create or replace function public.admin_cerrar_o_cobrar(p_client_id uuid)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  c public.clients%rowtype;
begin
  select * into c from public.clients where id = p_client_id;
  if not found then return null; end if;

  delete from public.payments
   where client_id = p_client_id and kind = 'saldo'
     and status in ('pendiente', 'rechazado');

  perform public.asegurar_cobro(p_client_id, 'saldo');

  if not public.todo_saldado(p_client_id) then
    update public.clients set status = 'saldo_pendiente' where id = p_client_id;
    return 'saldo_pendiente';
  end if;

  update public.clients set status = 'finalizado' where id = p_client_id;
  return 'finalizado';
end$$;

revoke all on function public.admin_cerrar_o_cobrar(uuid) from public, anon;
grant execute on function public.admin_cerrar_o_cobrar(uuid) to authenticated;

-- --------------------------------------------------------------------------
-- 5. Subir comprobante — igual que la migración 14, con cobro_a_pagar()
-- --------------------------------------------------------------------------
create or replace function public.portal_subir_comprobante(
  p_token   text,
  p_kind    text,
  p_imagen  text,
  p_nota    text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c           public.clients%rowtype;
  v_cobro     jsonb;
  v_recientes int;
begin
  select * into c from public.clients
  where access_token = p_token and is_active = true;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Link inválido o vencido.');
  end if;

  -- Límite ANTES de validar la imagen: si no, cada intento rechazado igual
  -- obliga al servidor a recibir y analizar 2 MB.
  select count(*) into v_recientes
  from public.payments
  where client_id = c.id
    and receipt_uploaded_at is not null
    and receipt_uploaded_at > now() - interval '1 hour';

  if v_recientes >= 5 then
    return jsonb_build_object('ok', false,
      'error', 'Subiste varios comprobantes seguidos. Esperá un rato o escribime por WhatsApp.');
  end if;

  if p_imagen is null or p_imagen !~ '^data:image/(png|jpe?g|webp);base64,' then
    return jsonb_build_object('ok', false, 'error', 'El archivo tiene que ser una imagen (JPG, PNG o WEBP).');
  end if;

  if char_length(p_imagen) > 2000000 then
    return jsonb_build_object('ok', false, 'error', 'La imagen es demasiado pesada.');
  end if;

  v_cobro := public.cobro_a_pagar(c.id, p_kind, true);

  if v_cobro ->> 'estado' = 'pagado' then
    return jsonb_build_object('ok', false, 'error', 'Ese pago ya figura como abonado.');
  elsif v_cobro ->> 'estado' <> 'pendiente' then
    return jsonb_build_object('ok', false, 'error', 'Ese pago no existe.');
  end if;

  update public.payments
     set receipt_image       = p_imagen,
         receipt_note        = nullif(left(coalesce(btrim(p_nota), ''), 500), ''),
         receipt_uploaded_at = now(),
         method              = 'transferencia',
         -- 'en_revision', NO 'pagado'. Una foto no es un pago.
         status              = 'en_revision'
   where id = (v_cobro -> 'pago' ->> 'id')::uuid;

  return jsonb_build_object('ok', true, 'status', 'en_revision');
end$$;

revoke all on function public.portal_subir_comprobante(text, text, text, text) from public;
grant execute on function public.portal_subir_comprobante(text, text, text, text) to anon, authenticated;

commit;
