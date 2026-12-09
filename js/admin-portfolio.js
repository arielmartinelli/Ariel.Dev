/**
 * admin-portfolio.js — Sección Portfolio del panel.
 *
 * Es el ABM de los proyectos públicos y sus categorías. Antes vivía dentro de
 * js/app.js, mezclado con el sitio público: todo visitante que entraba al
 * portfolio descargaba también este código, aunque nunca fuera a administrarlo.
 * Ahora está en el bundle de /admin y el sitio público no lo ve.
 *
 * La capa de datos (js/projects.js) no cambió: sigue siendo la misma para el
 * panel y para la web pública, con una sola definición de cómo se leen y
 * escriben los proyectos.
 */

import {
  getProjects, addProject, updateProject, deleteProject, reorderProjects, fijarProyectos,
  getCategories, addCategory, deleteCategory,
} from "./projects.js";
import { escapeHtml, safeUrl, sanitizeText, LIMITS } from "./security.js";
import { confirmar, avisar } from "./ui-dialogs.js";
import { anunciar } from "./a11y.js";
import { ico } from "./iconos.js";

const $ = (id) => document.getElementById(id);

/* Categorías base: no se pueden borrar porque el sitio y los filtros asumen
   que existen. La restricción también está en projects.js y en la base. */
const CATEGORIAS_BASE = ["landing", "ecommerce", "portfolio", "custom"];

let editando = null;      // id del proyecto en edición, o null
let categorias = [];

/* ==========================================================================
   Arranque (una sola vez)
   ========================================================================== */
export function iniciarSeccionPortfolio() {
  conectarFormulario();
  conectarCategorias();
  inicializarTechPresets();
}

export async function refrescarPortfolio({ forzar = true } = {}) {
  try {
    categorias = await getCategories({ forzar });
    pintarSelectCategorias();
    await pintarProyectos({ forzar });
    pintarCategorias();
  } catch (err) {
    console.error("refrescarPortfolio:", err);
    $("lista-proyectos").innerHTML =
      `<p class="admin-hint admin-error">No se pudieron cargar los proyectos.</p>`;
  }
}

/* ==========================================================================
   Formulario de proyecto
   ========================================================================== */
function conectarFormulario() {
  $("form-proyecto").addEventListener("submit", guardarProyecto);
  $("proj-cancelar").addEventListener("click", salirDeEdicion);
}

async function guardarProyecto(e) {
  e.preventDefault();

  const boton = $("proj-submit");
  // Sin esto, dos clics rápidos creaban el proyecto dos veces.
  if (boton.disabled) return;

  const title = sanitizeText($("proj-title").value, LIMITS.TITLE);
  const description = sanitizeText($("proj-desc").value, LIMITS.DESCRIPTION);
  const category = sanitizeText($("proj-category").value, LIMITS.CATEGORY);
  const rawDemo = $("proj-demo").value.trim();

  const tags = $("proj-tags").value
    .split(",")
    .map((t) => sanitizeText(t, LIMITS.TAG))
    .filter(Boolean)
    .slice(0, LIMITS.TAGS_COUNT);

  if (!title || !description) {
    avisar("Faltan datos", "El título y la descripción son obligatorios.", "warning");
    return;
  }

  // Solo http/https: bloquea javascript: y similares en el enlace de demo.
  const demoUrl = rawDemo ? safeUrl(rawDemo, "") : "#";
  if (rawDemo && !demoUrl) {
    avisar("Enlace inválido", "El link de la demo debe empezar con http:// o https://", "error");
    return;
  }

  const isFeatured = $("proj-featured") ? $("proj-featured").checked : false;
  if (isFeatured && !(await hayLugarEnPortada(editando))) return;
  const datos = { title, description, category, tags, demoUrl, isFeatured };

  boton.disabled = true;
  const textoOriginal = boton.textContent;
  boton.textContent = "Guardando…";

  try {
    const res = editando
      ? await updateProject({ ...datos, id: editando })
      : await addProject(datos);

    if (!res.ok) {
      avisar("No se pudo guardar", res.error || "Intentá de nuevo.", "error");
      return;
    }

    const eraEdicion = Boolean(editando);
    salirDeEdicion();
    await refrescarPortfolio();

    // El mensaje refleja lo que pasó de verdad: si Supabase rechazó la
    // escritura, el proyecto quedó SOLO en este navegador y hay que decirlo.
    if (res.persistido) {
      avisar(
        eraEdicion ? "Actualizado" : "Publicado",
        eraEdicion ? "Los cambios ya están en el servidor." : "El proyecto ya se ve en tu web.",
        "success"
      );
    } else {
      avisar("Guardado solo en este equipo", res.error || "", "warning");
    }
  } finally {
    boton.disabled = false;
    boton.textContent = textoOriginal;
  }
}

const PRESET_TECNOLOGIAS = [
  "HTML5", "CSS3", "JavaScript", "TypeScript", "Node.js", "Python",
  "React", "Next.js", "Vite", "TailwindCSS", "Bootstrap", "Vue", "Express",
  "Supabase", "Firebase", "PostgreSQL", "MongoDB", "Vercel",
  "Mercado Pago", "WhatsApp API", "E-Commerce", "Carrito", "Dashboard", "Responsive", "Modo Oscuro", "SEO", "Auth System", "Drag & Drop", "Charts"
];

function inicializarTechPresets() {
  const cont = $("tech-presets-container");
  if (!cont) return;

  cont.innerHTML = PRESET_TECNOLOGIAS.map((tech) => `
    <button type="button" class="tech-badge-btn" data-tech="${escapeHtml(tech)}">
      + ${escapeHtml(tech)}
    </button>
  `).join("");

  cont.querySelectorAll(".tech-badge-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      toggleTechTag(btn.dataset.tech);
    });
  });

  const inputTags = $("proj-tags");
  if (inputTags) {
    inputTags.addEventListener("input", actualizarEstadoBadgeTech);
  }
}

function toggleTechTag(tech) {
  const input = $("proj-tags");
  if (!input) return;

  let tags = input.value.split(",").map((t) => t.trim()).filter(Boolean);
  const index = tags.findIndex((t) => t.toLowerCase() === tech.toLowerCase());

  if (index >= 0) {
    tags.splice(index, 1);
  } else {
    tags.push(tech);
  }

  input.value = tags.join(", ");
  actualizarEstadoBadgeTech();
}

function actualizarEstadoBadgeTech() {
  const input = $("proj-tags");
  const cont = $("tech-presets-container");
  if (!input || !cont) return;

  const actualTags = input.value.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);

  cont.querySelectorAll(".tech-badge-btn").forEach((btn) => {
    const techLower = btn.dataset.tech.toLowerCase();
    const activo = actualTags.includes(techLower);
    btn.classList.toggle("activo", activo);
    /* El nombre de la tecnología sale de una lista fija del código, no de
       un input, pero va escapado igual: el día que esa lista se cargue desde
       la base, este innerHTML ya está cubierto. */
    btn.innerHTML = `${ico(activo ? "check" : "mas", "pico pico-xs")} ${escapeHtml(btn.dataset.tech)}`;
  });
}

function entrarEnEdicion(proyecto) {
  editando = proyecto.id;

  $("proj-title").value = proyecto.title;
  $("proj-category").value = proyecto.category;
  $("proj-demo").value = proyecto.demoUrl === "#" ? "" : proyecto.demoUrl;
  $("proj-tags").value = (proyecto.tags || []).join(", ");
  $("proj-desc").value = proyecto.description;
  if ($("proj-featured")) $("proj-featured").checked = Boolean(proyecto.isFeatured);
  actualizarEstadoBadgeTech();

  $("proj-form-titulo").textContent = "Editar proyecto";
  $("proj-submit").textContent = "Guardar cambios";
  $("proj-cancelar").classList.remove("hidden");

  $("proj-title").focus();
  $("proj-title").scrollIntoView({ behavior: "smooth", block: "center" });
  anunciar(`Editando ${proyecto.title}`);
}

function salirDeEdicion() {
  editando = null;
  $("form-proyecto").reset();
  if ($("proj-featured")) $("proj-featured").checked = false;
  actualizarEstadoBadgeTech();

  $("proj-form-titulo").textContent = "Cargar nuevo proyecto";
  $("proj-submit").textContent = "Agregar proyecto";
  $("proj-cancelar").classList.add("hidden");
}

/* ==========================================================================
   Lista de proyectos
   ========================================================================== */
let arrastreOrigenIndex = null;
let listaActual = [];   // lo que está dibujado ahora en el panel

async function pintarProyectos({ forzar = true, lista = null } = {}) {
  const cont = $("lista-proyectos");
  const proyectos = lista || await getProjects({ forzar });
  listaActual = proyectos;

  cont.innerHTML = "";

  if (proyectos.length === 0) {
    cont.innerHTML = `<p class="admin-hint">Todavía no hay proyectos publicados.</p>`;
    return;
  }

  proyectos.forEach((p, idx) => {
    const item = document.createElement("div");
    item.className = "admin-proyecto-item";
    item.draggable = true;

    // Eventos Drag & Drop
    item.addEventListener("dragstart", (ev) => {
      arrastreOrigenIndex = idx;
      item.classList.add("arrastrando");
      ev.dataTransfer.effectAllowed = "move";
    });

    item.addEventListener("dragend", () => {
      item.classList.remove("arrastrando");
      cont.querySelectorAll(".admin-proyecto-item").forEach((el) => el.classList.remove("drag-target"));
    });

    item.addEventListener("dragover", (ev) => {
      ev.preventDefault();
      ev.dataTransfer.dropEffect = "move";
      item.classList.add("drag-target");
    });

    item.addEventListener("dragleave", () => {
      item.classList.remove("drag-target");
    });

    item.addEventListener("drop", (ev) => {
      ev.preventDefault();
      item.classList.remove("drag-target");
      if (arrastreOrigenIndex !== null && arrastreOrigenIndex !== idx) {
        moverOrden(proyectos, arrastreOrigenIndex, idx);
      }
    });

    const meta = document.createElement("div");
    meta.className = "admin-proyecto-meta";
    meta.innerHTML = `
      <div class="admin-proyecto-nombre">
        ${escapeHtml(p.title)}
        ${p.isFeatured ? `<span class="admin-badge-destacado">${ico("estrella", "pico pico-sm", { relleno: true })} Portada</span>` : ""}
      </div>
      <div class="admin-proyecto-cat">${escapeHtml(etiquetaCategoria(p.category))}</div>`;

    const subir = document.createElement("button");
    subir.type = "button";
    subir.className = "admin-icon-btn mover";
    subir.disabled = idx === 0;
    subir.title = idx === 0 ? "Ya es el primero" : "Mover arriba";
    subir.setAttribute("aria-label", `Mover ${p.title} arriba`);
    subir.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>`;
    subir.addEventListener("click", () => moverOrden(proyectos, idx, idx - 1));

    const bajar = document.createElement("button");
    bajar.type = "button";
    bajar.className = "admin-icon-btn mover";
    bajar.disabled = idx === proyectos.length - 1;
    bajar.title = idx === proyectos.length - 1 ? "Ya es el último" : "Mover abajo";
    bajar.setAttribute("aria-label", `Mover ${p.title} abajo`);
    bajar.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
    bajar.addEventListener("click", () => moverOrden(proyectos, idx, idx + 1));

    const destacar = document.createElement("button");
    destacar.type = "button";
    destacar.className = `admin-icon-btn destacar ${p.isFeatured ? "activo" : ""}`;
    destacar.title = p.isFeatured ? "Sacar de la portada" : "Mostrar en la portada (máx. 5)";
    destacar.setAttribute("aria-label", p.isFeatured ? `Sacar ${p.title} de la portada` : `Mostrar ${p.title} en la portada`);
    destacar.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="${p.isFeatured ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
    destacar.addEventListener("click", () => toggleDestacado(p));

    const editar = document.createElement("button");
    editar.type = "button";
    editar.className = "admin-icon-btn editar";
    editar.setAttribute("aria-label", `Editar ${p.title}`);
    editar.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>`;
    editar.addEventListener("click", () => entrarEnEdicion(p));

    const borrar = document.createElement("button");
    borrar.type = "button";
    borrar.className = "admin-icon-btn borrar";
    borrar.setAttribute("aria-label", `Eliminar ${p.title}`);
    borrar.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;
    borrar.addEventListener("click", () => borrarProyecto(p));

    const acciones = document.createElement("div");
    acciones.className = "admin-proyecto-acciones";
    acciones.append(subir, bajar, destacar, editar, borrar);

    item.append(meta, acciones);
    cont.appendChild(item);
  });
}

/* ==========================================================================
   Portada: los 5 trabajos de la home
   La columna is_featured antes marcaba la «tarjeta grande» del diseño viejo.
   El v3 no tiene tarjetas grandes, así que ahora dice cuáles van en la home
   (la rueda del celular y la fila de la PC). Si marcás menos de 5, la home
   completa con los siguientes según el orden de la lista.
   ========================================================================== */
const MAX_PORTADA = 5;

async function hayLugarEnPortada(idActual = null) {
  const lista = listaActual.length ? listaActual : await getProjects();
  const marcados = lista.filter((p) => p.isFeatured && p.id !== idActual);
  if (marcados.length < MAX_PORTADA) return true;
  avisar(
    "La portada ya tiene 5",
    `Ya están ${marcados.map((p) => p.title).join(", ")}. Sacá uno de la portada (la estrella) antes de sumar otro.`,
    "warning"
  );
  return false;
}

async function toggleDestacado(proyecto) {
  const nuevoEstado = !proyecto.isFeatured;
  if (nuevoEstado && !(await hayLugarEnPortada(proyecto.id))) return;

  /* Se dibuja el cambio YA y se guarda por detrás. Antes se esperaba al
     servidor y después se volvía a pedir la lista entera. */
  const anterior = listaActual;
  const nueva = anterior.map((p) => (p.id === proyecto.id ? { ...p, isFeatured: nuevoEstado } : p));
  fijarProyectos(nueva);
  pintarProyectos({ lista: nueva });

  const res = await updateProject({ ...proyecto, isFeatured: nuevoEstado });
  if (!res.ok) {
    fijarProyectos(anterior);
    pintarProyectos({ lista: anterior });
    avisar("No se pudo cambiar la portada", res.error || "Intentá de nuevo.", "error");
    return;
  }

  /* `ok` NO quiere decir que haya quedado guardado en el servidor:
     updateProject() devuelve ok:true aunque Supabase rechace la escritura,
     porque deja el cambio en el localStorage de este navegador como
     respaldo. Mirando solo `ok`, la estrella se prendía, el panel decía que
     sí, y en /proyectos la tarjeta seguía igual que las otras — sin un solo
     cartel de error. Faltaba la columna is_featured en la tabla (migración
     16) y así estuvo, en silencio, desde que se agregó la función.
     moverOrden(), acá al lado, ya miraba `persistido`. Esta no. */
  if (!res.persistido) {
    avisar(
      "El cambio quedó solo en este navegador",
      `${res.error || "No se pudo guardar en el servidor."} En la página pública la portada va a seguir igual.`,
      "warning"
    );
    return;
  }

  anunciar(nuevoEstado
    ? `"${proyecto.title}" ahora se muestra en la portada.`
    : `"${proyecto.title}" salió de la portada.`);
}

async function moverOrden(proyectos, fromIndex, toIndex) {
  if (toIndex < 0 || toIndex >= proyectos.length) return;
  const listaClon = [...proyectos];
  const [removido] = listaClon.splice(fromIndex, 1);
  listaClon.splice(toIndex, 0, removido);

  // Igual que la estrella: primero se ve, después se guarda. A guardar van
  // copias con el lugar viejo (así se sabe cuáles cambiaron); lo dibujado ya
  // lleva el lugar nuevo, para que un segundo movimiento rápido compare bien.
  const aGuardar = listaClon.map((p) => ({ ...p }));
  pintarProyectos({ lista: listaClon.map((p, i) => ({ ...p, position: i })) });
  const res = await reorderProjects(aGuardar);

  if (res.ok) {
    anunciar("Orden de proyectos actualizado.");
    if (!res.persistido) {
      avisar(
        "Orden guardado en este navegador",
        res.error || "El orden quedó aplicado en tu equipo. Si no se guardó en Supabase para otros dispositivos, iniciá sesión en el panel de administración.",
        "warning"
      );
    }
  } else {
    avisar("No se pudo guardar el orden", res.error || "Intentá de nuevo.", "error");
  }
}

async function borrarProyecto(p) {
  const ok = await confirmar({
    titulo: "¿Eliminar proyecto?",
    texto: `Se va a borrar "${p.title}" de tu web. Esta acción no se puede deshacer.`,
    confirmar: "Sí, eliminar",
    peligroso: true,
  });
  if (!ok) return;

  const res = await deleteProject(p.id);
  if (editando === p.id) salirDeEdicion();
  await refrescarPortfolio();

  if (res.persistido) {
    avisar("Eliminado", "El proyecto ya no se ve en tu web.", "success");
  } else {
    avisar("Eliminado solo en este equipo", res.error || "", "warning");
  }
}

function etiquetaCategoria(id) {
  return categorias.find((c) => c.id === id)?.label || id || "Sin categoría";
}

/* ==========================================================================
   Categorías
   ========================================================================== */
function conectarCategorias() {
  const input = $("nueva-categoria");

  const crear = async () => {
    const label = input.value.trim();
    if (!label) {
      avisar("Falta el nombre", "Escribí cómo se va a llamar la categoría.", "warning");
      return;
    }

    const res = await addCategory(label);
    if (res.error) {
      avisar("No se pudo crear", res.error, "error");
      return;
    }

    input.value = "";
    await refrescarPortfolio();
    avisar("Categoría creada", res.aviso || `"${label}" ya está disponible.`,
      res.persistido ? "success" : "warning");
  };

  $("btn-agregar-categoria").addEventListener("click", crear);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); crear(); }
  });
}

function pintarSelectCategorias() {
  const select = $("proj-category");
  const seleccionada = select.value;

  select.innerHTML = "";
  categorias.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c.id;
    opt.textContent = c.label;
    select.appendChild(opt);
  });

  // Conservar la selección si esa categoría todavía existe.
  if (seleccionada && categorias.some((c) => c.id === seleccionada)) {
    select.value = seleccionada;
  }
}

function pintarCategorias() {
  const cont = $("lista-categorias");
  cont.innerHTML = "";

  if (categorias.length === 0) {
    cont.innerHTML = `<p class="admin-hint">No hay categorías cargadas.</p>`;
    return;
  }

  categorias.forEach((c) => {
    const esBase = CATEGORIAS_BASE.includes(c.id);

    const item = document.createElement("div");
    item.className = "admin-categoria-item";

    const nombre = document.createElement("div");
    nombre.className = "admin-categoria-nombre";
    nombre.textContent = c.label;

    const borrar = document.createElement("button");
    borrar.type = "button";
    borrar.className = "admin-icon-btn borrar";
    borrar.disabled = esBase;
    borrar.title = esBase ? "Las categorías base no se pueden borrar" : `Eliminar ${c.label}`;
    borrar.setAttribute("aria-label", borrar.title);
    borrar.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path></svg>`;

    if (!esBase) {
      borrar.addEventListener("click", async () => {
        const ok = await confirmar({
          titulo: "¿Eliminar categoría?",
          texto: `Se va a borrar "${c.label}".`,
          confirmar: "Sí, eliminar",
          peligroso: true,
        });
        if (!ok) return;

        const res = await deleteCategory(c.id);
        if (res.error) {
          avisar("No se pudo eliminar", res.error, "error");
          return;
        }
        await refrescarPortfolio();
        avisar("Eliminada", res.aviso || "La categoría se borró.",
          res.persistido ? "success" : "warning");
      });
    }

    item.append(nombre, borrar);
    cont.appendChild(item);
  });
}
