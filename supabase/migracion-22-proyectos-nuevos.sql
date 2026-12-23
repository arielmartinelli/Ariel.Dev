-- ==========================================================================
-- Migración 22 — Proyectos nuevos y la categoría «Sistemas y apps»
-- --------------------------------------------------------------------------
-- Suma 10 proyectos al portfolio, después de los que están en la portada.
-- Ninguno entra marcado en la portada: eso se elige desde el panel.
-- Las capturas ya están en el sitio, con el id de cada proyecto.
--
-- Cómo aplicarla: Supabase → SQL Editor → pegar todo → Run.
-- Se puede correr más de una vez: no duplica ni pisa lo que ya edites.
-- ==========================================================================

begin;

insert into public.categories (id, label)
select 'sistemas', 'Sistemas y apps'
 where not exists (select 1 from public.categories where id = 'sistemas');

do $$
declare
  nuevos jsonb := '[
    {"id": "659ff881-4b51-5e12-a12b-e75873e3b564", "title": "Pet Express", "category": "landing", "demo_url": "https://petexpress-ingleses.vercel.app/", "description": "Propuesta de rediseño para una peluquería canina de Florianópolis: servicios, reseñas y mapa. Podés enjuagar al perro de la portada con el mouse.", "tags": ["HTML5", "CSS3", "JavaScript", "Vercel", "Responsive", "Canvas", "MapLibre"]},
    {"id": "461aedf8-e269-5a17-b08e-8d7deb38f9c7", "title": "Villa Container", "category": "landing", "demo_url": "https://villa-container.vercel.app/", "description": "Propuesta de rediseño para una posada hecha con contenedores en Campinas, Brasil: galería, ficha de cada suite y consulta de fechas por WhatsApp.", "tags": ["HTML5", "CSS3", "JavaScript", "Vercel", "Responsive", "GSAP"]},
    {"id": "1431cf8e-f503-5e6c-b71a-eed7ca5da510", "title": "Pérola de Geribá", "category": "landing", "demo_url": "https://perola-de-geriba.vercel.app/", "description": "Departamentos de temporada en Búzios, en portugués y español: una página por alojamiento, calendario y consulta directa. El logo cobra vida en la portada.", "tags": ["HTML5", "CSS3", "JavaScript", "Vercel", "Responsive", "SEO"]},
    {"id": "493e1755-172f-55d0-a027-406e7da3e331", "title": "Autoescola da Barra", "category": "landing", "demo_url": "https://autoescola-da-barra.vercel.app/", "description": "Landing para una autoescuela de Balneário Camboriú: cómo sacar el registro paso a paso, reseñas, horarios y contacto, con la estética de las señales de tránsito.", "tags": ["HTML5", "CSS3", "JavaScript", "Vercel", "Responsive", "SVG"]},
    {"id": "f535c4da-c260-5814-ba0d-c304b849f4d6", "title": "Orvalto (demo)", "category": "landing", "demo_url": "https://orvalto.vercel.app/site.html", "description": "Demo para estéticas de autos: servicios con precio, antes y después y mapa 3D. La pintura de la portada se pule pasando el dedo o el mouse.", "tags": ["HTML5", "CSS3", "JavaScript", "Vercel", "Responsive", "WebGL"]},
    {"id": "17bbc81c-3471-5e42-bcae-0efb5ae099f6", "title": "¿Quién da más?", "category": "sistemas", "demo_url": "https://quien-da-mas.vercel.app/", "description": "Juego de subastas para dos: cada uno ofrece sus monedas para armar el mejor equipo, viaje o hamburguesa. En un mismo celular, online o contra la máquina.", "tags": ["JavaScript", "HTML5", "CSS3", "Online", "Juego", "Responsive"]},
    {"id": "25d190dd-97d5-5290-88ab-b63927311bda", "title": "Panchita", "category": "sistemas", "demo_url": "https://panchita.vercel.app/", "description": "App que arma tu semana de comidas según tus datos y te prepara la lista del súper con calorías y precios de referencia. Te acompaña una balanza en 3D.", "tags": ["JavaScript", "Three.js", "App web", "HTML5", "CSS3", "Responsive"]},
    {"id": "2dba5372-28b2-5a9c-9c70-66f185cca8dc", "title": "Enviador de mensajes", "category": "sistemas", "demo_url": "https://arieldev.com/sistemas#enviador", "description": "Programa de escritorio que manda mensajes de WhatsApp personalizados a una lista, por tandas y con reporte. Es de uso privado: se ve con un ejemplo.", "tags": ["Node.js", "Electron", "Automatización", "WhatsApp"]},
    {"id": "7048a99b-a163-55ce-94fb-818a57109655", "title": "Buscador de negocios", "category": "sistemas", "demo_url": "https://arieldev.com/sistemas#buscador", "description": "Busca negocios en Google Maps por rubro y ciudad, los puntúa y ordena, y lleva el seguimiento de cada contacto. Es de uso privado: se ve con un ejemplo.", "tags": ["Node.js", "Express", "Google Maps", "Automatización"]},
    {"id": "06db1dd5-7e68-5350-8f7d-2bc65b99e63e", "title": "Susurro", "category": "sistemas", "demo_url": "https://arieldev.com/sistemas#susurro", "description": "Extensión de Chrome que escucha la videollamada de ventas y sugiere con IA qué preguntar, solo a quien vende. Es de uso privado: se ve con un ejemplo.", "tags": ["Extensión de Chrome", "IA", "Transcripción", "Vercel"]}
  ]';
  lugar int;
  cuantos int;
begin
  -- Solo los que todavía no están.
  select coalesce(jsonb_agg(x order by n), '[]') into nuevos
    from jsonb_array_elements(nuevos) with ordinality as t(x, n)
   where not exists (select 1 from public.projects p where p.id::text = x->>'id');
  cuantos := jsonb_array_length(nuevos);
  if cuantos = 0 then return; end if;

  -- Van después del último de la portada; el resto se corre para abajo.
  select coalesce(max(position), -1) + 1 into lugar from public.projects where is_featured;
  update public.projects set position = position + cuantos where position >= lugar;

  insert into public.projects (id, title, category, demo_url, description, tags, position, is_featured)
  select r.id, r.title, r.category, r.demo_url, r.description, r.tags, lugar + n::int - 1, false
    from jsonb_array_elements(nuevos) with ordinality as t(x, n),
         lateral jsonb_populate_record(null::public.projects, x) as r;
end $$;

commit;

-- Control: tienen que salir 10 filas.
select position, title, category from public.projects
 where id in ('659ff881-4b51-5e12-a12b-e75873e3b564', '461aedf8-e269-5a17-b08e-8d7deb38f9c7', '1431cf8e-f503-5e6c-b71a-eed7ca5da510', '493e1755-172f-55d0-a027-406e7da3e331', 'f535c4da-c260-5814-ba0d-c304b849f4d6', '17bbc81c-3471-5e42-bcae-0efb5ae099f6', '25d190dd-97d5-5290-88ab-b63927311bda', '2dba5372-28b2-5a9c-9c70-66f185cca8dc', '7048a99b-a163-55ce-94fb-818a57109655', '06db1dd5-7e68-5350-8f7d-2bc65b99e63e')
 order by position;
