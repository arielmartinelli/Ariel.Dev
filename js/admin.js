/**
 * admin.js — Shell del panel propietario.
 *
 * Responsabilidades de este archivo:
 *   - Login y sesión (Supabase Auth).
 *   - Navegación entre las cuatro secciones.
 *   - La sección Resumen (KPIs + cola de trabajo).
 *
 * Las otras secciones viven en sus propios módulos:
 *   js/admin-clients.js    -> Clientes
 *   js/admin-portfolio.js  -> Portfolio
 *   js/admin-reviews.js    -> Reseñas
 *   (Cobros está acá abajo porque es una sola tabla)
 *
 * SOBRE LA SEGURIDAD: esconder el dashboard NO es un control de acceso. Todo
 * lo que se muestra viene de tablas con RLS que exigen que auth.uid() sea la
 * cuenta de Ariel. Si alguien entra a /admin sin sesión, ve el login; y si
 * lograra saltearlo desde la consola, las consultas volverían vacías porque
 * la autorización real está en el servidor.
 */

import { supabase, isSupabaseConfigured } from "./supabase.js";
import { adminTareasDeTodos, adminPagosDeTodos, adminListarClientes, adminMarcarTarea, adminMarcarPago, adminObtenerComprobante, ETIQUETA_PAGO } from "./clients.js";
import { escapeHtml, safeImageSrc } from "./security.js";
import { configurarDialogos, confirmar, avisar, avisoCorto, usarExitosCortos } from "./ui-dialogs.js";
import { anunciar } from "./a11y.js";
import { ico } from "./iconos.js";
import { coincide } from "./buscar.js";
import { iniciarSeccionClientes, refrescarClientes, abrirFicha, situacion, hayCambiosSinGuardar } from "./admin-clients.js";
import { iniciarSeccionPortfolio, refrescarPortfolio } from "./admin-portfolio.js";
import { iniciarSeccionResenas, refrescarResenas } from "./admin-reviews.js";

const $ = (id) => document.getElementById(id);

const TITULOS = {
  resumen: "Resumen",
  clientes: "Clientes",
  cobros: "Cobros",
  portfolio: "Portfolio",
  resenas: "Reseñas",
};

let vistaActual = "resumen";
let seccionesIniciadas = false;

/* Datos compartidos entre Resumen y Cobros: se piden una vez por refresco. */
let cacheTareas = [];
let cachePagos = [];
let cacheClientes = [];

let filtroTareas = "pendientes";
let filtroCobros = "todos";
let buscaCobros = "";
let faltanTablas = false;

/* Proyectos con las tareas desplegadas en el Resumen. Arrancan TODOS
   plegados: con 5 clientes activos, la lista abierta era una pared de texto
   donde no se distinguia un proyecto de otro. */
const desplegados = new Set();

/* Sube con cada cosa que se guarda. Una lectura que empezó antes de un cambio
   trae datos viejos: si el número no coincide al volver, se descarta. */
let version = 0;
let guardando = 0;
let colaTareas = Promise.resolve();

const usd = (n) =>
  `USD ${Number(n || 0).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

/* ==========================================================================
   LOGIN
   ========================================================================== */
$("form-login").addEventListener("submit", async (e) => {
  e.preventDefault();

  const boton = $("btn-login");
  const error = $("login-error");
  const email = $("login-email").value.trim();
  const password = $("login-password").value;

  error.textContent = "";

  if (!isSupabaseConfigured) {
    error.textContent = "Falta configurar Supabase (.env). No se puede validar el acceso.";
    return;
  }

  boton.disabled = true;
  boton.textContent = "Entrando…";

  try {
    const { data, error: errAuth } = await supabase.auth.signInWithPassword({ email, password });
    if (errAuth) throw errAuth;
    if (!data?.session?.access_token) throw new Error("Sesión inválida.");

    await entrarAlPanel();
  } catch (err) {
    // El motivo real va a la consola (es tu navegador); en pantalla se muestra
    // un mensaje genérico, que es lo que vería alguien probando contraseñas.
    console.error("Error de login:", err?.message || err);
    error.textContent = "Credenciales incorrectas.";
  } finally {
    boton.disabled = false;
    boton.textContent = "Acceder";
    $("login-password").value = "";
  }
});

const botones = (accion) => document.querySelectorAll(`[data-panel="${accion}"]`);

botones("salir").forEach((b) => b.addEventListener("click", cerrarSesion));

async function cerrarSesion() {
  const ok = await confirmar({
    titulo: "¿Cerrar sesión?",
    texto: "Vas a volver a la pantalla de acceso.",
    confirmar: "Sí, salir",
    icono: "question",
  });
  if (!ok) return;

  try {
    await supabase.auth.signOut();
  } finally {
    $("login-email").value = "";
    volverAlLogin();
  }
}

/* Modo claro y menú achicado. Se recuerdan en este navegador; al cargar los
   aplica public/panel-previo.js, antes de que se dibuje la página. */
function recordar(clave, valor) {
  try { localStorage.setItem(clave, valor); } catch { /* modo privado: dura lo que dure la pestaña */ }
}

function nombrarBotones() {
  const claro = document.body.classList.contains("light-theme");
  const chica = document.body.classList.contains("barra-chica");
  const poner = (accion, texto) => botones(accion).forEach((b) => {
    b.title = texto;
    b.setAttribute("aria-label", texto);
    const t = b.querySelector(".admin-tab-texto");
    if (t) t.textContent = texto;
  });
  poner("tema", claro ? "Modo oscuro" : "Modo claro");
  poner("achicar", chica ? "Agrandar menú" : "Achicar menú");
}
nombrarBotones();

botones("tema").forEach((b) => b.addEventListener("click", () => {
  const claro = document.body.classList.toggle("light-theme");
  document.body.classList.toggle("dark-theme", !claro);
  recordar("panel-tema", claro ? "claro" : "oscuro");
  nombrarBotones();
}));
botones("achicar").forEach((b) => b.addEventListener("click", () => {
  recordar("panel-barra", document.body.classList.toggle("barra-chica") ? "chica" : "grande");
  nombrarBotones();
}));

/**
 * Vuelve a la pantalla de acceso.
 * @param {string} motivo  Se muestra en el login para que no parezca un
 *                         cierre de sesión arbitrario.
 */
function volverAlLogin(motivo = "") {
  $("admin-shell").classList.add("hidden");
  $("admin-login").classList.remove("hidden");
  $("login-password").value = "";
  $("login-error").textContent = motivo;
}

/**
 * Vigila la sesión.
 *
 * BUG CORREGIDO: no había nada escuchando el estado de autenticación. Si
 * dejabas el panel abierto y el token vencía (o el refresco fallaba porque se
 * cortó internet), TODAS las acciones empezaban a fallar con errores de
 * permisos — y la pantalla seguía mostrando datos viejos como si nada. Se
 * veía como "el panel se rompió", no como "se venció la sesión".
 *
 * Ahora, apenas Supabase avisa que no hay sesión, se vuelve al login con el
 * motivo escrito.
 */
supabase.auth.onAuthStateChange((evento, sesion) => {
  const panelAbierto = !$("admin-shell").classList.contains("hidden");

  if ((evento === "SIGNED_OUT" || !sesion) && panelAbierto) {
    volverAlLogin("Tu sesión venció. Volvé a entrar para seguir.");
  }
});

async function entrarAlPanel() {
  $("admin-login").classList.add("hidden");
  $("admin-shell").classList.remove("hidden");

  if (!seccionesIniciadas) {
    iniciarSeccionClientes();
    iniciarSeccionPortfolio();
    iniciarSeccionResenas();
    iniciarRefrescoPanel();
    seccionesIniciadas = true;
  }
  cambiarVista(vistaDeLaUrl(), { historial: false });

  await refrescarTodo();
}

/* ==========================================================================
   NAVEGACIÓN
   ========================================================================== */
const PESTANAS = () => Array.from(document.querySelectorAll(".admin-tab[data-vista]"));

/* La sección va en la dirección (/admin#cobros): al recargar seguís donde
   estabas, y el «atrás» del teléfono vuelve a la sección anterior. */
const vistaDeLaUrl = () => {
  const v = location.hash.slice(1);
  return Object.hasOwn(TITULOS, v) ? v : "resumen";
};
window.addEventListener("popstate", () => {
  if (vistaDeLaUrl() !== vistaActual) cambiarVista(vistaDeLaUrl(), { historial: false });
});

function cambiarVista(vista, { historial = true } = {}) {
  if (historial && vista !== vistaActual) history.pushState(null, "", `#${vista}`);
  vistaActual = vista;

  PESTANAS().forEach((btn) => {
    const activa = btn.dataset.vista === vista;
    btn.classList.toggle("activo", activa);
    // aria-current le dice al lector de pantalla en qué sección está parado;
    // el color solo no transmite eso.
    if (activa) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });

  document.querySelectorAll(".admin-vista").forEach((sec) => {
    sec.classList.toggle("hidden", sec.id !== `vista-${vista}`);
  });

  $("admin-titulo").textContent = TITULOS[vista] || "Panel";
  document.title = `${TITULOS[vista]} · Ariel.Dev`;

  // Al cambiar de sección se espera empezar arriba, no donde había quedado
  // la sección anterior.
  window.scrollTo({ top: 0, behavior: "instant" });

  anunciar(`Sección ${TITULOS[vista]}`);
}

PESTANAS().forEach((btn, i, todas) => {
  btn.addEventListener("click", () => cambiarVista(btn.dataset.vista));

  // Flechas izquierda/derecha entre pestañas: es el patrón que espera quien
  // navega con teclado en una barra de pestañas.
  btn.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const paso = e.key === "ArrowRight" ? 1 : -1;
    const siguiente = todas[(i + paso + todas.length) % todas.length];
    siguiente.focus();
    cambiarVista(siguiente.dataset.vista);
  });
});

/* ==========================================================================
   REFRESCO GENERAL
   ========================================================================== */
$("btn-refrescar").addEventListener("click", () => refrescarTodo());

// El aviso de comprobantes no solo informa: lleva directo a donde se resuelve.
$("aviso-revisar")?.addEventListener("click", () => irACobros("revisar"));

function irACobros(filtro) {
  elegirFiltroCobros(filtro);
  cambiarVista("cobros");
}

function irACliente(id, pestana) {
  cambiarVista("clientes");
  abrirFicha(id, pestana);
}

// Los números del Resumen son atajos a la lista de la que salen.
document.querySelectorAll("[data-ir]").forEach((b) => b.addEventListener("click", () => {
  const [vista, filtro] = b.dataset.ir.split(":");
  if (vista === "cobros") irACobros(filtro);
  else if (vista === "tareas") $("titulo-tareas").scrollIntoView({ behavior: "smooth", block: "start" });
  else cambiarVista(vista);
}));

/**
 * Vuelve a pedir clientes, tareas y cobros después de guardar algo.
 * No toca portfolio ni reseñas: ahí no cambió nada, y pedirlos también era
 * buena parte de la demora de cada acción.
 */
export async function refrescarDatos() {
  const v = ++version;
  let datos;
  try {
    datos = await Promise.all([adminListarClientes(), adminTareasDeTodos(), adminPagosDeTodos()]);
  } catch (e) {
    console.error("refrescarDatos:", e);
    avisoCorto("No pude actualizar la pantalla", "Tocá el botón de actualizar, arriba a la derecha.");
    return;
  }
  if (v !== version || guardando) return;
  [cacheClientes, cacheTareas, cachePagos] = datos;
  pintarDatos();
}

function pintarDatos() {
  pintarResumen();
  pintarBadges();
  pintarCobros();
  refrescarClientes(cacheClientes);
  firmaPanel = firmaDelPanel();
}

export async function refrescarTodo() {
  const boton = $("btn-refrescar");
  boton.classList.add("girando");
  boton.disabled = true;

  try {
    // Las tres consultas van en paralelo: son independientes entre sí y
    // esperarlas en fila triplicaría el tiempo de carga del panel.
    let sinEsquema = false;
    const atrapar = (e) => {
      console.error(e);
      if (e?.faltaEsquema) sinEsquema = true;
      return [];
    };

    const [clientes, tareas, pagos] = await Promise.all([
      adminListarClientes().catch(atrapar),
      adminTareasDeTodos().catch(atrapar),
      adminPagosDeTodos().catch(atrapar),

      // Las reseñas se pintan solas y no alimentan ningún KPI, así que van en
      // la misma tanda pero con su propio manejo de error: si fallan, el resto
      // del panel tiene que cargar igual.
      refrescarResenas().catch((e) => console.error("Reseñas:", e)),
    ]);

    cacheClientes = clientes;
    cacheTareas = tareas;
    cachePagos = pagos;

    // Si las tablas todavía no existen, no tiene sentido pintar listas vacías
    // y dejar que el usuario descubra el problema recién al apretar "crear":
    // se explica arriba de todo qué falta hacer.
    faltanTablas = sinEsquema;
    pintarAvisoEsquema();

    /* ORDEN DE APARICION: primero los números, después las listas.
       Los cuatro KPIs son cuatro textos: se pintan en microsegundos. Las
       listas de tareas, cobros y clientes son cientos de nodos y tardan
       bastante más. Pintando todo en el mismo bloque, los números no se ven
       hasta que termina lo pesado, aunque ya estuvieran calculados.
       El await de abajo le devuelve el control al navegador para que DIBUJE
       los números antes de ponerse con el resto. */
    pintarResumen();
    pintarBadges();
    await new Promise((listo) => requestAnimationFrame(() => listo()));

    pintarCobros();
    refrescarClientes(clientes);
    firmaPanel = firmaDelPanel();
    await refrescarPortfolio();
  } finally {
    boton.classList.remove("girando");
    boton.disabled = false;
  }
}

/* ==========================================================================
   Actualización automática del panel
   --------------------------------------------------------------------------
   Cuando un cliente hace algo —acepta la demo, paga, sube un comprobante,
   carga un cambio— aparece solo, sin tener que apretar refrescar.

   Es el mismo mecanismo que usa el portal del cliente, con los mismos tres
   cuidados y uno más propio del panel:

   1. Pestaña en segundo plano: no consulta nada.
   2. Al volver a la pestaña: consulta al instante.
   3. Si nada cambió, no repinta (repintar cierra la ficha que tengas abierta).
   4. No repinta con un diálogo abierto ni mientras estés escribiendo. Sin
      esto, revisar un comprobante o cargar una tarea se te cortaba a la mitad.
   ========================================================================== */
const REFRESCO_PANEL_MS = 45000;
let firmaPanel = "";

/** Resumen de lo que, si cambia, amerita repintar el panel. */
function firmaDelPanel() {
  return JSON.stringify([
    cacheClientes.map((c) => [c.id, c.status, c.progreso, c.comprobantes_a_revisar,
                              c.tareas_total, c.tareas_hechas, c.view_count]),
    cachePagos.map((p) => [p.id, p.status]),
    cacheTareas.map((t) => [t.id, t.done]),
  ]);
}

/** ¿Hay algo abierto que no se puede interrumpir? */
function panelOcupado() {
  if (guardando || hayCambiosSinGuardar()) return true;
  if (document.querySelector(".swal2-container")) return true;

  const f = document.activeElement;
  return Boolean(
    f && ["INPUT", "TEXTAREA", "SELECT"].includes(f.tagName) &&
    (f.value || f.tagName === "SELECT")
  );
}

async function revisarNovedadesPanel() {
  if (document.hidden || faltanTablas) return;
  if (panelOcupado()) return;

  const v = version;
  let clientes, tareas, pagos;
  try {
    [clientes, tareas, pagos] = await Promise.all([
      adminListarClientes(), adminTareasDeTodos(), adminPagosDeTodos(),
    ]);
  } catch {
    return;   // Un corte de red no debe vaciar el panel ni tirar un cartel.
  }

  // Mientras se esperaba la respuesta se guardó algo o se empezó a escribir.
  if (v !== version || panelOcupado()) return;

  const antes = firmaPanel;
  const revisarAntes = cachePagos.filter((p) => p.status === "en_revision").length;

  cacheClientes = clientes;
  cacheTareas = tareas;
  cachePagos = pagos;

  if (firmaDelPanel() === antes) return;

  pintarDatos();

  // Un comprobante nuevo es plata esperando tu OK: eso sí merece un aviso.
  const revisarAhora = cachePagos.filter((p) => p.status === "en_revision").length;
  if (revisarAhora > revisarAntes) {
    anunciar("Llegó un comprobante nuevo.");
    avisar("Comprobante nuevo",
           "Un cliente subió un comprobante. Revisalo en Cobros para que el proyecto avance.",
           "info");
  } else {
    anunciar("El panel se actualizó.");
  }
}

function iniciarRefrescoPanel() {
  setInterval(revisarNovedadesPanel, REFRESCO_PANEL_MS);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) revisarNovedadesPanel();
  });
  window.addEventListener("focus", revisarNovedadesPanel);
}

/**
 * Aviso de instalación pendiente.
 *
 * Sin esto, el panel se veía perfecto y vacío, y el único síntoma aparecía al
 * intentar crear un cliente: un cartel rojo que decía "no se pudo completar la
 * operación". Eso manda a buscar el problema al código, cuando en realidad
 * falta correr un script. El error tiene que apuntar al arreglo.
 */
function pintarAvisoEsquema() {
  const existente = document.getElementById("aviso-esquema");
  if (existente) existente.remove();

  if (!faltanTablas) {
    document.getElementById("btn-abrir-alta")?.removeAttribute("disabled");
    return;
  }

  // Sin tablas no se puede crear nada: se deshabilita en vez de dejar que
  // el usuario complete un formulario que va a fallar sí o sí.
  document.getElementById("btn-abrir-alta")?.setAttribute("disabled", "");

  const aviso = document.createElement("div");
  aviso.id = "aviso-esquema";
  aviso.className = "admin-aviso-setup";
  aviso.setAttribute("role", "alert");
  aviso.innerHTML = `
    <div class="admin-aviso-icono">${ico("engranaje", "pico pico-lg")}</div>
    <div>
      <p class="admin-aviso-titulo">Falta un paso para activar el sector clientes</p>
      <p class="admin-aviso-texto">
        Las tablas <code>clients</code>, <code>client_tasks</code> y <code>payments</code>
        todavía no existen en tu Supabase. Por eso no se pueden crear clientes.
      </p>
      <ol class="admin-aviso-pasos">
        <li>Entrá a <strong>Supabase → SQL Editor → New query</strong>.</li>
        <li>Pegá el contenido completo de <code>supabase/portal-clientes.sql</code>.</li>
        <li>Apretá <strong>Run</strong> y revisá el resultado de las consultas del final.</li>
        <li>Volvé acá y tocá el botón de actualizar (↻, arriba a la derecha).</li>
      </ol>
      <p class="admin-aviso-texto">
        El script es idempotente: se puede correr más de una vez sin romper nada.
      </p>
    </div>`;

  // Se muestra en las dos secciones que dependen de esas tablas.
  document.getElementById("vista-resumen")?.prepend(aviso);
  document.getElementById("vista-clientes")?.prepend(aviso.cloneNode(true));
}

/**
 * Un proyecto está "activo" si no terminó ni se rechazó.
 *
 * Se define por descarte a propósito. Antes era una lista blanca de tres
 * etapas, y al pasar el flujo a 9 los proyectos que estaban esperando el
 * anticipo, eligiendo dominio o esperando el saldo desaparecían de los KPIs:
 * el panel decía "0 clientes activos" con medio trabajo en curso. Con la
 * lista negra, cualquier etapa nueva entra sola.
 */
const estaActivo = (c) => !["finalizado", "rechazado"].includes(c.status);

/* Un cobro cuenta como «por cobrar» si no entró y el proyecto sigue vivo:
   sumar lo de uno rechazado infla el número con plata que no va a entrar.
   Resumen y Cobros usan esta misma regla, así los dos dicen lo mismo. */
const porCobrar = (p) => p.status !== "pagado" &&
  cacheClientes.find((c) => c.id === p.clientId)?.status !== "rechazado";
const aRevisar = (p) => p.status === "en_revision";
const sumar = (lista) => lista.reduce((t, p) => t + p.amountUsd, 0);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* Los números de la barra son SOLO lo que espera algo tuyo. */
function pintarBadges() {
  const poner = (id, valor, etiqueta) => {
    const el = $(id);
    if (!el) return;
    el.hidden = valor === 0;
    el.textContent = valor > 99 ? "99+" : String(valor);
    el.setAttribute("aria-label", valor === 0 ? "" : `${valor} ${etiqueta}`);
  };

  poner("badge-pendientes", cacheTareas.filter((t) => !t.done).length, "tareas pendientes");
  poner("badge-clientes", cacheClientes.filter((c) => situacion(c).turno === "ariel").length, "proyectos esperando algo tuyo");
  poner("badge-cobros", cachePagos.filter(aRevisar).length, "comprobantes a revisar");
}

/* ==========================================================================
   SECCIÓN RESUMEN
   ========================================================================== */
function pintarResumen() {
  // --- KPIs ---
  const pagados = cachePagos.filter((p) => p.status === "pagado");
  const pendientes = cachePagos.filter(porCobrar);

  const activos = cacheClientes.filter(estaActivo);
  const finalizados = cacheClientes.filter((c) => c.status === "finalizado").length;

  const tareasPendientes = cacheTareas.filter((t) => !t.done);
  const pedidasPorCliente = tareasPendientes.filter((t) => t.source === "cliente").length;

  /* Sacar la marca de esqueleto antes de escribir: el valor vivía adentro de
     un <span class="hueso">, y asignar textContent lo reemplaza, pero el
     atributo quedaría puesto y el CSS seguiría tratándolo como fantasma. */
  document.querySelectorAll('.admin-kpi-valor[data-esqueleto], .admin-kpi-nota[data-esqueleto]')
    .forEach((e) => e.removeAttribute("data-esqueleto"));

  $("kpi-cobrado").textContent = usd(sumar(pagados));
  $("kpi-cobrado-nota").textContent = plural(pagados.length, "cobro acreditado", "cobros acreditados");

  $("kpi-pendiente").textContent = usd(sumar(pendientes));
  $("kpi-pendiente-nota").textContent = plural(pendientes.length, "cobro sin acreditar", "cobros sin acreditar");

  $("kpi-activos").textContent = String(activos.length);
  $("kpi-activos-nota").textContent = plural(finalizados, "finalizado", "finalizados");

  $("kpi-tareas").textContent = String(tareasPendientes.length);
  $("kpi-tareas-nota").textContent = tareasPendientes.length === 0
    ? "nada pendiente"
    : pedidasPorCliente
      ? plural(pedidasPorCliente, "pedida por clientes", "pedidas por clientes")
      : "cargadas por vos";

  // Aviso de comprobantes esperando tu revisión. Va arriba de todo porque es
  // plata que ya entró y todavía no está registrada.
  const revisar = cachePagos.filter(aRevisar).length;
  const avisoRev = $("aviso-revisar");
  if (avisoRev) {
    avisoRev.hidden = revisar === 0;
    $("aviso-revisar-texto").textContent =
      `${plural(revisar, "comprobante", "comprobantes")} de transferencia esperando que lo revises.`;
  }

  pintarTurnos();
  pintarColaDeTrabajo();
}

const FLECHA = `<svg class="turno-flecha" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;

/**
 * Los proyectos activos separados por quién tiene que mover: vos o el cliente.
 * Cada renglón dice qué falta y abre la ficha donde se resuelve.
 */
function pintarTurnos() {
  const grupos = { ariel: [], cliente: [] };
  cacheClientes.forEach((c) => {
    const s = situacion(c);
    if (estaActivo(c) || s.turno === "ariel") (grupos[s.turno] || grupos.cliente).push({ c, s });
  });

  const pintar = (id, lista, vacio) => {
    $(`${id}-cuenta`).textContent = String(lista.length);
    const cont = $(id);
    cont.innerHTML = lista.length ? "" : `<p class="turno-vacio">${vacio}</p>`;
    lista.forEach(({ c, s }) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "turno-fila";
      b.innerHTML = `
        <span class="turno-txt"><b>${escapeHtml(c.project_name)}</b><span>${escapeHtml(s.texto)}</span></span>
        <span class="turno-etapa">${escapeHtml(s.etapa)}</span>
        ${FLECHA}`;
      b.addEventListener("click", () => {
        // Un comprobante se resuelve acá mismo, sin pasar por la ficha.
        const pago = s.comprobante && cachePagos.find((p) => p.clientId === c.id && aRevisar(p));
        if (pago) revisarComprobante(pago);
        else irACliente(c.id, s.pestana);
      });
      cont.appendChild(b);
    });
  };
  pintar("turno-ariel", grupos.ariel, "Nada por ahora: ningún proyecto te está esperando.");
  pintar("turno-cliente", grupos.cliente, "No hay proyectos esperando una respuesta.");
}

function pintarColaDeTrabajo() {
  const cont = $("resumen-proyectos");
  cont.innerHTML = "";

  // Agrupar las tareas por proyecto. Se usa un Map para conservar el orden en
  // que aparecen y no reordenar el tablero en cada refresco.
  const porProyecto = new Map();
  cacheTareas.forEach((t) => {
    if (!porProyecto.has(t.clientId)) {
      porProyecto.set(t.clientId, {
        clientId: t.clientId,
        projectName: t.projectName,
        clientName: t.clientName,
        tareas: [],
      });
    }
    porProyecto.get(t.clientId).tareas.push(t);
  });

  // Proyectos en producción sin ninguna tarea: igual se muestran, porque
  // "sin tareas cargadas" es información — significa que hay que cargarlas.
  cacheClientes
    .filter((c) => c.status === "en_produccion" && !porProyecto.has(c.id))
    .forEach((c) => {
      porProyecto.set(c.id, {
        clientId: c.id,
        projectName: c.project_name,
        clientName: c.client_name,
        tareas: [],
      });
    });

  // Los que tienen más pendientes primero: es lo que hay que atacar.
  const grupos = Array.from(porProyecto.values())
    .map((g) => {
      const cliente = cacheClientes.find((c) => c.id === g.clientId);
      return {
        ...g,
        progreso: cliente ? cliente.progreso : 0,
        pendientes: g.tareas.filter((t) => !t.done).length,
        hechas: g.tareas.filter((t) => t.done).length,
      };
    })
    .sort((a, b) => b.pendientes - a.pendientes);

  const visibles = grupos.filter((g) => {
    if (filtroTareas === "pendientes") return g.pendientes > 0;
    if (filtroTareas === "hechas") return g.hechas > 0;
    return g.tareas.length > 0 || g.pendientes === 0;
  });

  if (visibles.length === 0) {
    cont.innerHTML = `
      <div class="admin-vacio">
        <div class="admin-vacio-icono">${ico(filtroTareas === "pendientes" ? "checkCirculo" : "bandeja", "pico pico-lg")}</div>
        <p class="admin-vacio-titulo">${
          filtroTareas === "pendientes" ? "No tenés nada pendiente" : "Todavía no hay nada acá"
        }</p>
        <p class="admin-hint">${
          filtroTareas === "pendientes"
            ? "Cuando un cliente pida cambios, aparecen automáticamente en esta lista."
            : "Las tareas completadas van a aparecer acá."
        }</p>
      </div>`;
    return;
  }

  visibles.forEach((g) => cont.appendChild(tarjetaProyecto(g)));
}

function tarjetaProyecto(g) {
  const abierto = desplegados.has(g.clientId);

  const card = document.createElement("article");
  card.className = `res-proyecto ${abierto ? "abierto" : ""}`;

  // La cabecera es un <button>: se puede abrir con Enter o Espacio, y el
  // lector de pantalla anuncia si esta expandido o no.
  const cabecera = document.createElement("button");
  cabecera.type = "button";
  cabecera.className = "res-proyecto-head";
  cabecera.setAttribute("aria-expanded", String(abierto));
  cabecera.innerHTML = `
    <svg class="res-flecha" width="16" height="16" viewBox="0 0 24 24" fill="none"
         stroke="currentColor" stroke-width="2.5" stroke-linecap="round"
         stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>
    <div class="res-proyecto-info">
      <div class="res-proyecto-nombre">${escapeHtml(g.projectName)}</div>
      <div class="res-proyecto-cliente">${escapeHtml(g.clientName)}</div>
    </div>
    <div class="res-proyecto-derecha">
      ${g.pendientes > 0
        ? `<span class="res-contador">${g.pendientes} pendiente${g.pendientes === 1 ? "" : "s"}</span>`
        : `<span class="res-contador listo">al día</span>`}
      <div class="res-progreso">
        <div class="res-barra"><div class="res-barra-fill" style="width:${g.progreso}%"></div></div>
        <span class="res-progreso-num">${g.progreso}%</span>
      </div>
    </div>
  `;

  cabecera.addEventListener("click", () => {
    if (desplegados.has(g.clientId)) desplegados.delete(g.clientId);
    else desplegados.add(g.clientId);
    pintarColaDeTrabajo();
  });

  card.appendChild(cabecera);

  // Las tareas solo se construyen si el proyecto esta abierto: con muchos
  // clientes, generar todos los nodos y esconderlos cuesta igual.
  if (!abierto) return card;

  const lista = document.createElement("div");
  lista.className = "res-tareas";

  const mostrar = g.tareas.filter((t) => {
    if (filtroTareas === "pendientes") return !t.done;
    if (filtroTareas === "hechas") return t.done;
    return true;
  });

  if (mostrar.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "res-vacio";
    vacio.textContent = g.tareas.length === 0
      ? "Sin tareas cargadas. Agregalas desde la ficha del cliente."
      : "Nada para mostrar con este filtro.";
    lista.appendChild(vacio);
  }

  mostrar.forEach((t) => lista.appendChild(filaTarea(t)));

  const ver = document.createElement("button");
  ver.type = "button";
  ver.className = "res-ver-ficha";
  ver.textContent = "Abrir la ficha del cliente";
  ver.addEventListener("click", () => irACliente(g.clientId, "avance"));
  lista.appendChild(ver);
  card.appendChild(lista);
  return card;
}

/**
 * Marca una tarea: se ve en el momento y se guarda por detrás. Si el servidor
 * la rechaza, vuelve atrás y se avisa.
 */
async function marcarTarea(id, hecha, { deshacer = true } = {}) {
  const aplicar = (valor) => {
    const t = cacheTareas.find((x) => x.id === id);
    if (!t || t.done === valor) return;
    t.done = valor;
    const c = cacheClientes.find((x) => x.id === t.clientId);
    if (c) c.tareas_hechas = Number(c.tareas_hechas) + (valor ? 1 : -1);
    pintarResumen();
    pintarBadges();
  };

  version++;
  guardando++;
  aplicar(hecha);
  if (deshacer) {
    avisoCorto(hecha ? "Tarea completada" : "Tarea reabierta", "", {
      accion: "Deshacer", alTocar: () => marcarTarea(id, !hecha, { deshacer: false }),
    });
  }

  // En fila: si se toca «Deshacer» enseguida, el segundo cambio tiene que
  // llegar después del primero, no correr una carrera con él.
  const turno = colaTareas
    .then(() => adminMarcarTarea(id, hecha))
    .catch((e) => ({ ok: false, error: e?.message || "Sin conexión." }));
  colaTareas = turno;
  const res = await turno;
  guardando--;

  if (!res.ok) {
    aplicar(!hecha);
    avisar("No se pudo actualizar", res.error, "error");
  }
  // El progreso del proyecto lo calcula la base: se vuelve a pedir una sola
  // vez, cuando terminó de guardarse la última.
  if (!guardando) await refrescarDatos();
}

function filaTarea(t) {
  const fila = document.createElement("div");
  fila.className = `res-tarea ${t.done ? "hecha" : ""}`;

  const check = document.createElement("input");
  check.type = "checkbox";
  check.checked = t.done;
  check.id = `rt-${t.id}`;

  check.addEventListener("change", () => marcarTarea(t.id, check.checked));

  const etiqueta = document.createElement("label");
  etiqueta.htmlFor = check.id;
  etiqueta.className = "res-tarea-texto";
  etiqueta.textContent = t.title;

  fila.append(check, etiqueta);

  if (t.source === "cliente") {
    const origen = document.createElement("span");
    origen.className = "res-tarea-origen";
    origen.textContent = "pidió el cliente";
    fila.appendChild(origen);
  }

  return fila;
}

document.querySelectorAll("[data-filtro-tareas]").forEach((btn) => {
  btn.addEventListener("click", () => {
    filtroTareas = btn.dataset.filtroTareas;
    document.querySelectorAll("[data-filtro-tareas]").forEach((b) =>
      b.classList.toggle("activo", b === btn));
    pintarColaDeTrabajo();
  });
});

/* ==========================================================================
   SECCIÓN COBROS
   ========================================================================== */
function pintarCobros() {
  const FILTROS = {
    todos: () => true,
    revisar: aRevisar,
    pendiente: porCobrar,
    pagado: (p) => p.status === "pagado",
  };

  $("cob-cobrado").textContent = usd(sumar(cachePagos.filter(FILTROS.pagado)));
  $("cob-pendiente").textContent = usd(sumar(cachePagos.filter(porCobrar)));
  $("cob-revisar").textContent = usd(sumar(cachePagos.filter(aRevisar)));

  document.querySelectorAll("[data-filtro-cobros]").forEach((b) => {
    b.querySelector("span").textContent = String(cachePagos.filter(FILTROS[b.dataset.filtroCobros]).length);
  });

  const cont = $("tabla-cobros");
  cont.innerHTML = "";

  // Lo que espera tu OK va primero.
  const filas = cachePagos
    .filter(FILTROS[filtroCobros])
    .filter((p) => coincide(buscaCobros, p.projectName, p.clientName, p.concepto))
    .sort((x, y) => Number(aRevisar(y)) - Number(aRevisar(x)));

  if (filas.length === 0) {
    cont.innerHTML = `
      <div class="admin-vacio">
        <div class="admin-vacio-icono">${ico("billete", "pico pico-lg")}</div>
        <p class="admin-vacio-titulo">${buscaCobros ? "Ningún cobro coincide con la búsqueda" : "No hay cobros con este filtro"}</p>
        <p class="admin-hint">Los cobros se generan solos cuando un cliente acepta pasar a producción.</p>
      </div>`;
    return;
  }

  const wrap = document.createElement("div");
  wrap.className = "admin-tabla-wrap";
  wrap.innerHTML = `
    <table class="admin-tabla">
      <thead>
        <tr>
          <th scope="col">Proyecto</th>
          <th scope="col">Concepto</th>
          <th scope="col">Monto</th>
          <th scope="col">Estado</th>
          <th scope="col">Medio</th>
          <th scope="col">Fecha</th>
          <th scope="col"><span class="sr-only">Acciones</span></th>
        </tr>
      </thead>
      <tbody></tbody>
    </table>`;

  const tbody = wrap.querySelector("tbody");

  filas.forEach((p) => {
    const tr = document.createElement("tr");
    const fecha = p.paidAt || p.createdAt;

    tr.innerHTML = `
      <td>
        <span class="admin-td-proyecto">
          <strong>${escapeHtml(p.projectName)}</strong>
          <span>${escapeHtml(p.clientName)}</span>
        </span>
      </td>
      <td data-col="Concepto">${escapeHtml(ETIQUETA_PAGO[p.kind] || p.kind)}${p.concepto
        ? `<span class="admin-td-concepto">${escapeHtml(p.concepto)}</span>` : ""}</td>
      <td class="num" data-col="Monto">${escapeHtml(usd(p.amountUsd))}</td>
      <td data-col="Estado"><span class="admin-badge ${escapeHtml(p.status)}">${escapeHtml(etiquetaEstado(p.status))}</span></td>
      <td data-col="Medio">${escapeHtml(etiquetaMedio(p.method))}</td>
      <td data-col="Fecha">${fecha ? escapeHtml(formatearFecha(fecha)) : "—"}</td>
      <td class="admin-td-acciones"></td>`;

    const celda = tr.querySelector(".admin-td-acciones");

    if (p.status === "en_revision") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary btn-sm";
      btn.textContent = "Revisar";
      btn.addEventListener("click", () => revisarComprobante(p));
      celda.appendChild(btn);
    }
    const ver = document.createElement("button");
    ver.type = "button";
    ver.className = "btn btn-outline btn-sm";
    ver.textContent = "Ver ficha";
    ver.setAttribute("aria-label", `Ver los cobros de ${p.projectName}`);
    ver.addEventListener("click", () => irACliente(p.clientId, "cobros"));
    celda.appendChild(ver);

    tbody.appendChild(tr);
  });

  cont.appendChild(wrap);
}

/**
 * Abre el comprobante en grande y deja aprobarlo o rechazarlo.
 *
 * La imagen NO viene en la consulta general de cobros: son cientos de KB por
 * fila y traerlas todas para mostrar una sola es un desperdicio. Se pide
 * recién al abrir.
 */
export async function revisarComprobante(pago) {
  const Swal = window.Swal;
  if (!Swal) return;

  Swal.fire({ title: "Abriendo comprobante…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });

  const comprobante = await adminObtenerComprobante(pago.id);
  Swal.close();

  if (!comprobante?.imagen) {
    avisar("Sin comprobante", "No se encontró la imagen de este pago.", "warning");
    return;
  }

  // safeImageSrc además de escapeHtml: escapar solo impide romper el atributo,
  // no valida QUÉ se está cargando. Hoy la única vía de entrada es la función
  // del portal, que valida el formato — pero esta pantalla no tiene por qué
  // depender de eso. Un SVG con <script> adentro se bloquea acá también.
  const imagenSegura = safeImageSrc(comprobante.imagen, "");
  if (!imagenSegura) {
    avisar("Comprobante inválido", "El archivo guardado no es una imagen válida.", "error");
    return;
  }

  const r = await Swal.fire({
    title: `${ETIQUETA_PAGO[pago.kind] || pago.kind} · ${usd(pago.amountUsd)}`,
    html: `
      <p style="margin-bottom:12px;font-size:.9rem;opacity:.8">
        ${escapeHtml(pago.projectName)} — ${escapeHtml(pago.clientName)}
      </p>
      <img src="${escapeHtml(imagenSegura)}" alt="Comprobante de transferencia"
           style="width:100%;max-height:52vh;object-fit:contain;border-radius:12px;
                  border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.3)">
      ${comprobante.nota
        ? `<p style="margin-top:12px;font-size:.88rem"><strong>Nota del cliente:</strong> ${escapeHtml(comprobante.nota)}</p>`
        : ""}
      <p style="margin-top:14px;font-size:.82rem;opacity:.7">
        Verificá el monto y que el dinero esté realmente en tu cuenta antes de aprobar.
      </p>`,
    width: 620,
    showCancelButton: true,
    showDenyButton: true,
    confirmButtonText: "Aprobar cobro",
    denyButtonText: "Rechazar",
    cancelButtonText: "Cerrar",
    confirmButtonColor: "#22c55e",
    denyButtonColor: "#ef4444",
  });

  if (r.isConfirmed) {
    const res = await adminMarcarPago(pago.id, { status: "pagado", method: "transferencia" });
    if (!res.ok) {
      avisar("No se pudo aprobar", res.error, "error");
      return;
    }
    await refrescarDatos();

    // Aprobar un comprobante no solo suma plata: el trigger de la base mueve
    // el proyecto a la etapa siguiente (anticipo → cambios, saldo → en línea).
    // Conviene decirlo, si no parece que aprobar y avanzar fueran dos cosas
    // distintas que hay que hacer por separado.
    const efecto = {
      anticipo: " Si estaba esperando este pago, el proyecto pasó a «Aplicando los cambios».",
      total: " Si estaba esperando este pago, el proyecto pasó a «Aplicando los cambios».",
      cuota: " Si estaba esperando este pago, el proyecto avanzó solo.",
      saldo: " Si no queda nada pendiente, el proyecto quedó finalizado y el cliente ya ve su link.",
    }[pago.kind] || "";

    avisar("Cobro aprobado",
           `Ya se sumó a tu dashboard y el cliente lo ve acreditado.${efecto}`, "success");
  } else if (r.isDenied) {
    const res = await adminMarcarPago(pago.id, { status: "pendiente", method: "transferencia" });
    if (!res.ok) {
      avisar("No se pudo rechazar", res.error, "error");
      return;
    }
    await refrescarDatos();
    avisar("Comprobante rechazado", "El pago volvió a quedar pendiente. Avisale al cliente por WhatsApp.", "info");
  }
}

function etiquetaEstado(estado) {
  return {
    pendiente: "Pendiente",
    en_proceso: "En proceso",
    en_revision: "A revisar",
    pagado: "Pagado",
    rechazado: "Rechazado",
  }[estado] || estado;
}

function etiquetaMedio(medio) {
  return { mercadopago: "Mercado Pago", transferencia: "Transferencia", efectivo: "Efectivo", otro: "Otro" }[medio] || "—";
}

function formatearFecha(iso) {
  try {
    return new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return "—";
  }
}

function elegirFiltroCobros(filtro) {
  filtroCobros = filtro;
  buscaCobros = $("buscar-cobros").value = "";
  document.querySelectorAll("[data-filtro-cobros]").forEach((b) =>
    b.classList.toggle("activo", b.dataset.filtroCobros === filtro));
  pintarCobros();
}
document.querySelectorAll("[data-filtro-cobros]").forEach((btn) =>
  btn.addEventListener("click", () => elegirFiltroCobros(btn.dataset.filtroCobros)));
$("buscar-cobros").addEventListener("input", (e) => {
  buscaCobros = e.target.value;
  pintarCobros();
});

/* ==========================================================================
   ARRANQUE
   ========================================================================== */
(async function iniciar() {
  configurarDialogos();
  usarExitosCortos();

  if (!isSupabaseConfigured) {
    $("login-error").textContent =
      "Supabase no está configurado en este entorno (falta el .env).";
    return;
  }

  // Si ya hay sesión válida, se entra directo: obligar a loguearse de nuevo en
  // cada recarga no aporta seguridad (el token sigue siendo válido) y molesta.
  try {
    const { data } = await supabase.auth.getSession();
    if (data?.session?.access_token) {
      await entrarAlPanel();
    }
  } catch (err) {
    console.error("No se pudo verificar la sesión:", err?.message || err);
  }
})();
