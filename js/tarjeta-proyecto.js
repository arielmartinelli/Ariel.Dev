/**
 * tarjeta-proyecto.js — LA tarjeta de un proyecto, en un solo lugar.
 *
 * Antes cada página armaba la suya: la home (js/app.js) y /proyectos
 * (js/proyectos.js) tenían su propia copia del marco de navegador, de las
 * pastillas de lenguajes, del dominio, del botón «Visitar página» y de la
 * versión «cargando». Si cambiabas algo en una, la otra quedaba distinta.
 *
 * Ahora las dos páginas piden la tarjeta acá:
 *
 *   tarjetaApilada(proyecto, i, etiquetaCategoria)   → la del mazo de la home
 *   tarjetaApiladaEsqueleto(i)                       → su versión «cargando»
 *   tarjetaGrilla(proyecto, etiquetaCategoria)       → la de /proyectos
 *   tarjetaGrillaEsqueleto(destacada)                → su versión «cargando»
 *
 * Todo dato del proyecto viene de la base y se trata como no confiable: se
 * escapa en contexto HTML y las URL pasan por safeUrl, ACÁ, una sola vez.
 *
 * Los esqueletos usan EXACTAMENTE las mismas clases que la tarjeta real: el
 * alto lo calcula el mismo CSS, así que cuando llegan los datos la página no
 * salta. (Los esqueletos escritos a mano en index.html y proyectos.html son
 * para el primer pintado, antes de que cargue este archivo; si cambiás la
 * estructura de la tarjeta, cambialos también.)
 */
import { escapeHtml, safeUrl, LIMITS } from "./security.js";
import { pantallaViva } from "./vista-viva.js";

/** El dominio que se muestra en la barra del marco: sin https:// ni www. */
export function dominioDe(url) {
  try {
    const u = new URL(String(url));
    if (!/^https?:$/.test(u.protocol)) return "";
    return u.hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Lo que las dos tarjetas necesitan del proyecto, ya escapado. */
function datos(p, etiquetaCategoria) {
  const demo = safeUrl(p.demoUrl);
  return {
    id: escapeHtml(String(p.id)),
    titulo: escapeHtml(p.title),
    desc: escapeHtml(p.description || ""),
    demo,
    tieneDemo: Boolean(demo && demo !== "#"),
    dominio: escapeHtml(dominioDe(p.demoUrl)),
    categoria: escapeHtml(etiquetaCategoria ? etiquetaCategoria(p.category) : ""),
    tags: (p.tags || [])
      .slice(0, LIMITS.TAGS_COUNT)
      .map((t) => `<span class="tag">${escapeHtml(String(t).trim().slice(0, LIMITS.TAG))}</span>`)
      .join(""),
  };
}

/** Marco de navegador (ver .marco-nav en styles.css). */
function marco(dominio, pantalla, esqueleto = false) {
  return `
    <div class="marco-nav">
      <div class="marco-nav-barra"${esqueleto ? "" : ' aria-hidden="true"'}>
        <span class="marco-nav-punto"></span>
        <span class="marco-nav-punto"></span>
        <span class="marco-nav-punto"></span>
        <span class="marco-nav-url${esqueleto ? " hueso" : ""}">${esqueleto ? "&nbsp;" : dominio}</span>
      </div>
      <div class="marco-nav-pantalla">${pantalla}</div>
    </div>`;
}

// width/height fijos: en la home el CSS no le da tamaño a esta flecha y sin
// ellos el <svg> se estira a todo el ancho del botón. En /proyectos el CSS
// de .pcard-link svg igual le gana a estos atributos.
const FLECHA = `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
     stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
</svg>`;

const HUESOS_TEXTO = `
  <span class="hueso hueso-linea"></span>
  <span class="hueso hueso-linea"></span>
  <span class="hueso hueso-linea"></span>`;

const HUESOS_PILDORAS = `
  <span class="hueso hueso-pildora"></span>
  <span class="hueso hueso-pildora"></span>
  <span class="hueso hueso-pildora"></span>`;

/* ==========================================================================
   Home: la tarjeta del mazo apilado
   El `top` inicial es solo para el primer cuadro: app.js lo recalcula
   (medidasApilado) apenas las tarjetas existen.
   ========================================================================== */
function topInicial(i) {
  return `z-index:${i + 1}; top: calc(160px + ${i * 35}px);`;
}

export function tarjetaApilada(p, i, etiquetaCategoria) {
  const d = datos(p, etiquetaCategoria);
  const link = d.tieneDemo ? `
      <a href="${escapeHtml(d.demo)}" target="_blank" rel="noopener noreferrer" class="stack-card-link">
        Visitar página
        ${FLECHA}
      </a>` : "";
  return `
    <div class="stage-card" style="${topInicial(i)}">
      <div class="stage-card-inner reveal-on-scroll" data-number="0${i + 1}">
        <div class="stack-card-info">
          <span class="stack-card-tag">${d.categoria}</span>
          <h3 class="stack-card-title">${d.titulo}</h3>
          <p class="stack-card-desc">${d.desc}</p>
          <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 24px;">${d.tags}</div>
          ${link}
        </div>
        <div class="stage-img-box">
          ${marco(d.dominio, pantallaViva(d.demo, d.titulo, p.id))}
        </div>
      </div>
    </div>`;
}

export function tarjetaApiladaEsqueleto(i) {
  return `
    <div class="stage-card" data-esqueleto aria-hidden="true" style="${topInicial(i)}">
      <div class="stage-card-inner">
        <div class="stack-card-info">
          <span class="stack-card-tag hueso">&nbsp;</span>
          <h3 class="stack-card-title"><span class="hueso hueso-titulo">&nbsp;</span></h3>
          <p class="stack-card-desc hueso-parrafo">${HUESOS_TEXTO}</p>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:24px;">${HUESOS_PILDORAS}</div>
          <span class="stack-card-link"><span class="hueso hueso-chico">&nbsp;</span></span>
        </div>
        <div class="stage-img-box">
          ${marco("", '<div class="hueso stage-img"></div>', true)}
        </div>
      </div>
    </div>`;
}

/* ==========================================================================
   /proyectos: la tarjeta de la grilla
   La tarjeta entera es el link cuando hay demo: un <article> con un link
   chiquito adentro obliga a apuntar; así el objetivo táctil es la tarjeta.
   data-id: el filtro animado (FLIP) reconoce la misma tarjeta antes y
   después de filtrar.
   ========================================================================== */
export function tarjetaGrilla(p, etiquetaCategoria) {
  const d = datos(p, etiquetaCategoria);
  const destacada = p.isFeatured ? " pcard-destacada" : "";
  const abre = d.tieneDemo
    ? `<a class="pcard${destacada}" data-id="${d.id}" href="${escapeHtml(d.demo)}" target="_blank" rel="noopener noreferrer">`
    : `<article class="pcard pcard-sin-demo${destacada}" data-id="${d.id}">`;
  const cierra = d.tieneDemo ? "</a>" : "</article>";
  return `
    ${abre}
      <div class="pcard-img-box">
        ${marco(d.dominio, pantallaViva(d.demo, d.titulo, p.id))}
        <span class="pcard-tag">${d.categoria}</span>
      </div>
      <div class="pcard-cuerpo">
        <h2 class="pcard-titulo">${d.titulo}</h2>
        <p class="pcard-desc">${d.desc}</p>
        ${d.tags ? `<div class="pcard-tags">${d.tags}</div>` : ""}
        ${d.tieneDemo ? `<span class="pcard-link">Visitar página ${FLECHA}</span>` : ""}
      </div>
    ${cierra}`;
}

export function tarjetaGrillaEsqueleto(destacada = false) {
  return `
    <div class="pcard${destacada ? " pcard-destacada" : ""}" data-esqueleto aria-hidden="true">
      <div class="pcard-img-box">
        ${marco("", '<div class="hueso hueso-bloque"></div>', true)}
      </div>
      <div class="pcard-cuerpo">
        <h2 class="pcard-titulo"><span class="hueso hueso-titulo">&nbsp;</span></h2>
        <p class="pcard-desc hueso-parrafo">${HUESOS_TEXTO}</p>
        <div class="pcard-tags">${HUESOS_PILDORAS}</div>
        <span class="pcard-link"><span class="hueso hueso-chico">&nbsp;</span></span>
      </div>
    </div>`;
}
