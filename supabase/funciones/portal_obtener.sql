-- ==========================================================================
-- portal_obtener(token) — LA ficha del portal del cliente
-- --------------------------------------------------------------------------
-- Es todo lo que ve un cliente en su link privado (/cliente/<token>):
-- datos del proyecto, etapa, pagos, comprobantes, pestañas, links.
--
-- ESTE ARCHIVO ES LA ÚNICA FUENTE DE VERDAD.
-- Antes la función se reescribió en 11 archivos (migraciones 02 a 15) y las
-- últimas dos la cambiaban buscando y reemplazando texto adentro de la
-- versión que estaba en la base (regexp_replace sobre pg_get_functiondef).
-- Nadie podía leer en un solo lugar qué ve el cliente, y un cambio que no
-- encajaba podía romper el portal sin aviso.
--
-- Esta versión es la que corre hoy: la de la migración 12 con los cinco
-- reemplazos de las migraciones 14 y 15 ya aplicados (plan_fijado,
-- concepto, secciones + metodos_pago, cuotas_mp y el link de producción).
--
-- CÓMO SE CAMBIA DE AHORA EN MÁS
--   1. Editar ESTE archivo.
--   2. Supabase → SQL Editor → pegar el archivo entero → Run.
--   3. Si el cambio lo necesita el portal (js/cliente.js), publicar después.
--   Nunca más parches con regexp_replace ni copias en una migración nueva.
--
-- CÓMO COMPROBAR QUE ES IDÉNTICA A LA QUE CORRE HOY (antes de aplicarla)
--   Con el token de un cliente real (lo ves en el panel):
--     select md5(public.portal_obtener('TOKEN')::text);   -- anotar el resultado
--   Correr este archivo, y repetir la consulta: el md5 tiene que ser el MISMO.
-- ==========================================================================

CREATE OR REPLACE FUNCTION public.portal_obtener(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  c           public.clients%ROWTYPE;
  v_progreso  int;
  v_total     numeric;
  v_resultado jsonb;
BEGIN
  IF p_token IS NULL OR char_length(p_token) < 20 THEN
    RETURN NULL;
  END IF;

  SELECT * INTO c FROM public.clients
  WHERE access_token = p_token AND is_active = true;

  -- Mismo resultado para token inexistente y para link revocado: no se le
  -- confirma a nadie que un token "existe pero esta desactivado".
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  UPDATE public.clients
     SET last_seen_at = now(), view_count = view_count + 1
   WHERE id = c.id;

  v_progreso := public.calcular_progreso(c.id);
  v_total    := c.price_usd + CASE WHEN c.domain_choice = 'propio'
                                   THEN c.domain_extra_usd ELSE 0 END;

  SELECT jsonb_build_object(
    -- Campos elegidos A MANO. Nunca to_jsonb(c): eso filtraria el
    -- access_token y las admin_notes al navegador del cliente.
    'client_name',        c.client_name,
    'project_name',       c.project_name,
    'project_brief',      c.project_brief,

    -- Documentos: si es un link, va entero; si es un PDF guardado, va solo
    -- el nombre y la bandera. El contenido se pide aparte.
    'proposal_url',       CASE WHEN c.proposal_url LIKE 'data:%' THEN NULL ELSE c.proposal_url END,
    'proposal_filename',  c.proposal_filename,
    'proposal_es_pdf',    (c.proposal_url LIKE 'data:application/pdf%'),

    'brief_pdf_url',      CASE WHEN c.brief_pdf_url LIKE 'data:%' THEN NULL ELSE c.brief_pdf_url END,
    'brief_pdf_filename', c.brief_pdf_filename,
    'brief_es_pdf',       (c.brief_pdf_url LIKE 'data:application/pdf%'),

    'budget_pdf_url',      CASE WHEN c.budget_pdf_url LIKE 'data:%' THEN NULL ELSE c.budget_pdf_url END,
    'budget_pdf_filename', c.budget_pdf_filename,
    'budget_es_pdf',       (c.budget_pdf_url LIKE 'data:application/pdf%'),

    -- "Demo lista" sin link NO es demo lista: se le informa la etapa anterior
    -- para que vea el cartel de espera y no un boton que no abre nada.
    'status',             CASE WHEN c.status = 'demo_lista' AND COALESCE(c.demo_url,'') = ''
                               THEN 'demo_pendiente' ELSE c.status END,

    'demo_url',           c.demo_url,
    'price_usd',          c.price_usd,
    'payment_plan',c.payment_plan,
    'plan_fijado',c.plan_fijado,
    'secciones',          c.secciones,
    'metodos_pago',       to_jsonb(c.metodos_pago),
    'domain_choice',      c.domain_choice,
    'domain_name',        c.domain_name,
    'domain_extra_usd',   c.domain_extra_usd,
    'total_usd',          v_total,
    'client_decision',    c.client_decision,
    'progreso',           v_progreso,
    'created_at',         c.created_at,

    'production_url', CASE WHEN c.status = 'finalizado' OR public.seccion_abierta(c.secciones, 'produccion')THEN c.production_url ELSE NULL END,

    'tareas', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', t.id,
               'title', t.title,
               'done', t.done,
               'source', t.source,
               'pdf_name', t.pdf_name,
               'tiene_pdf', (t.pdf_data IS NOT NULL)
             ) ORDER BY t.position, t.created_at)
      FROM public.client_tasks t WHERE t.client_id = c.id
    ), '[]'::jsonb),

    'pagos', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'kind',p.kind, 'concepto',p.concepto, 'cuotas_mp', p.cuotas_mp, 'amount_usd', p.amount_usd,
               'status', p.status, 'paid_at', p.paid_at, 'method', p.method,
               'tiene_comprobante', (p.receipt_image IS NOT NULL),
               'comprobante_fecha', p.receipt_uploaded_at,
               -- Nuevo en la migracion 12. Con esto el portal arma el
               -- comprobante en PDF sin pedirle nada mas a la base.
               'amount_ars',        p.amount_ars,
               'nro_recibo',        p.receipt_number,
               'recibo_fecha',      p.receipt_issued_at
             ) ORDER BY p.created_at)
      FROM public.payments p WHERE p.client_id = c.id
    ), '[]'::jsonb)
  ) INTO v_resultado;

  RETURN v_resultado;
END$function$;

REVOKE ALL ON FUNCTION public.portal_obtener(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_obtener(text) TO anon, authenticated;
