-- ==========================================================================
-- Migración 18 — Descripciones nuevas de los proyectos del portfolio
-- --------------------------------------------------------------------------
-- Antes había descripciones de una línea («Saas de gestión de turnos») y
-- otras copiadas entre proyectos. Estas dicen qué es, para quién es y qué
-- hace cada sitio. Medidas en la página: cada una entra en los 3 renglones
-- de la tarjeta, en PC y en el celular.
--
-- Cómo aplicarla: Supabase → SQL Editor → pegar todo → Run.
-- Solo cambia la columna description; no toca nada más.
-- ==========================================================================

begin;

-- Estudio Jurídico Jaime Casa Toledo
update projects set description = 'Web para un estudio jurídico de ciudadanías europeas, visas, jubilaciones y sucesiones. Explica cada trámite y lleva la consulta directo a WhatsApp.' where id = '79a1b2ab-3f93-4502-87c5-e16fd82ae928';
-- Fymcor
update projects set description = 'Web para una empresa de fletes y mudanzas de Córdoba: mudanzas, fletes y guardamuebles, con presupuesto en un clic y contacto por WhatsApp.' where id = 'e98160cd-5030-45c7-9e3f-1220a3923c9c';
-- La Juntada Eventos
update projects set description = 'Web para catering y eventos: gastronomía, bebidas, mobiliario y sonido, con un cotizador online que arma el presupuesto del evento al instante.' where id = '943222a1-9a83-4e94-b1f0-5ec7ffd0d86b';
-- Delta Tigre
update projects set description = 'Sitio de reservas para dos casas de madera sobre el Arroyo Gambado, en el Delta de Tigre: fotos de cada casa, disponibilidad y reserva directa.' where id = 'a5920f84-e189-4a3b-a008-1f704e1ebe5e';
-- Turnero Pro
update projects set description = 'SaaS de turnos online: cada negocio tiene su página de reservas y su agenda, y sus clientes eligen servicio y horario solos desde un link.' where id = '3f37e610-3bfa-478f-8fe5-a52c422ffa9c';
-- Mooving
update projects set description = 'Landing para una empresa de movimiento de suelo: flota de excavadoras y camiones, presupuesto en 24 h y cotización directa por WhatsApp.' where id = '8fababbb-97d6-4c86-855d-c1ed54a0f7bd';
-- Mi Barrio Bar
update projects set description = 'Web para un bodegón y salón de eventos de Córdoba: cotizador instantáneo, reservas para ver los partidos y panel para editar la carta.' where id = '48e7ccd0-f8be-452c-9cf2-0e7ece0153b9';
-- Chape
update projects set description = 'Landing para una mueblería con presupuestador interactivo: el cliente elige el mueble y recibe un precio estimado al instante.' where id = '107f7ba9-a731-4d8d-b293-c087118be565';
-- Sarvach Barberia
update projects set description = 'Web para una barbería de Alta Córdoba con turnos online: el cliente reserva servicio y horario, y el local maneja la agenda desde su panel.' where id = '4b5fa64b-bad1-4430-bb01-f5b37540ec8a';
-- Magica Studio
update projects set description = 'Landing para un centro de depilación definitiva: explica el tratamiento, las zonas y los resultados, y lleva a reservar la sesión por WhatsApp.' where id = '94c1f29a-ff61-4c18-aa29-0e4c5c5b998f';
-- Iphone cba
update projects set description = 'Tienda de iPhones nuevos y seminuevos: catálogo con estado de batería y garantía, carrito de compras y agenda de citas para el showroom.' where id = '7c6172f4-15b3-4348-9c24-e42a2d2f50d4';
-- pedilo
update projects set description = 'SaaS de pedidos para gastronomía: menú digital con combos, pedidos por WhatsApp, cobro con Mercado Pago y cocina en vivo. Sin comisiones.' where id = 'e81fb504-e26c-448d-a638-aaa229a3e0d6';
-- Rapaz Abogado
update projects set description = 'Landing para un estudio de defensa penal en Buenos Aires: presenta al abogado y sus áreas, con consulta de casos y línea de urgencias a un toque.' where id = '0f3546e9-7154-4f49-8d13-429d66ea04af';
-- Abel Fitness
update projects set description = 'Web para un entrenador personal: planes de entrenamiento, acreditaciones y resultados, para convertir seguidores en alumnos.' where id = 'b82bff06-f538-4c25-b7ab-f251e1b59cf5';
-- RR Patagonia
update projects set description = 'Inmobiliaria de Bariloche: catálogo de propiedades en venta y alquiler con buscador, ficha de cada inmueble con fotos y contacto directo.' where id = 'a80b20fc-1f73-4e1c-826b-6d2a8dfcf20e';
-- Departamentos La Fe
update projects set description = 'Alquiler temporario de departamentos en Ushuaia: fotos de cada unidad, opiniones de huéspedes, consulta de disponibilidad y reserva directa.' where id = 'abc6ee47-c766-4623-a182-d55a513af458';
-- Estudio Alonso
update projects set description = 'Landing para un estudio de defensa penal: servicios explicados con claridad, trayectoria del estudio y pedido de entrevista en un clic.' where id = '300fbb55-0fcf-4cef-b0b5-280723bd7bd9';
-- Demo concesionaria
update projects set description = 'Demo de concesionaria de autos usados: catálogo con buscador por marca, modelo y año, ficha de cada auto y consulta por WhatsApp.' where id = '97046220-0ab5-44b3-91b4-ab354a2f682a';
-- Concesionaria Demo
update projects set description = 'Concesionaria completa: catálogo con buscador y ficha de cada auto, más un panel de administración para cargar autos, fotos y precios.' where id = '9fba56e5-2ba3-431d-a8cd-a0e43570d960';

commit;
