/**
 * trabajos.js — los trabajos de la home.
 *
 * PC: la sección queda fija y el scroll vertical mueve la fila hacia el
 * costado. Cada trabajo va en un marco de navegador con la captura de
 * escritorio (public/images/pc/<id>.webp).
 *
 * Celular: una rueda de teléfonos con la captura en vista mobile
 * (public/images/movil/<id>.webp). La del medio queda grande y de frente;
 * las demás giran alrededor de un punto debajo y se achican. Se pasa con el
 * dedo o con las flechas, y es infinita: después de la última vuelve la
 * primera. La última carta lleva a /proyectos. Tocar una de costado la trae
 * al medio; tocar la del medio abre el sitio.
 *
 * Si falta una captura, se muestra la inicial del proyecto.
 */
import { escapeHtml, safeUrl } from "../security.js";

const MINIMO_PORTADA = 5;
const ETIQUETAS = { landing: "Landing page", custom: "Desarrollo a medida", ecommerce: "Tienda online", portfolio: "Sitio de marca", invitacion: "Invitación digital", sistemas: "Sistemas y apps" };
export const etiqueta = (c) => ETIQUETAS[c] || c || "Proyecto";

export function dominioDe(url) {
  try { return new URL(String(url)).hostname.replace(/^www\./, ""); } catch { return ""; }
}

/**
 * Barra de arriba del teléfono: hora, isla, señal y batería. Tiene su propio
 * lugar, y la captura empieza debajo: antes la isla tapaba logos y menús.
 */
const hora = () => { const d = new Date(); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
const barraEstado = () => `<div class="obra-estado" aria-hidden="true">
        <span data-hora>${hora()}</span><i></i>
        <span><svg viewBox="0 0 32 11" fill="currentColor"><rect x="0" y="7" width="2" height="4" rx=".6"/><rect x="3" y="5" width="2" height="6" rx=".6"/><rect x="6" y="2.5" width="2" height="8.5" rx=".6"/><rect x="9" y="0" width="2" height="11" rx=".6"/><rect x="14.5" y=".5" width="15" height="10" rx="2.8" fill="none" stroke="currentColor" opacity=".5"/><rect x="16" y="2" width="10" height="7" rx="1.5"/><rect x="30.5" y="3.7" width="1.3" height="3.6" rx=".6" opacity=".5"/></svg></span>
      </div>`;
setInterval(() => document.querySelectorAll("[data-hora]").forEach((e) => { e.textContent = hora(); }), 20000);

/** Una tarjeta: marco de PC + teléfono (el CSS muestra uno u otro). */
export function tarjeta(p, i) {
  const titulo = escapeHtml(p.title);
  const url = safeUrl(p.demoUrl);
  const tieneLink = url && url !== "#";
  const id = encodeURIComponent(String(p.id));
  const inicial = escapeHtml((p.title || "?").trim().charAt(0).toUpperCase());
  const etq = escapeHtml(etiqueta(p.category));
  const abre = tieneLink
    ? `<a class="obra" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" aria-label="${titulo}: abrir el sitio" data-i="${i}">`
    : `<article class="obra" data-i="${i}">`;
  return `${abre}
      <div class="obra-marco">
        <div class="obra-barra"><i></i><i></i><i></i><span>${escapeHtml(dominioDe(url))}</span></div>
        <div class="obra-pc"><img src="/images/pc/${id}.webp" alt="" loading="lazy" decoding="async" data-inicial="${inicial}" data-respaldo="${tieneLink ? escapeHtml(capturaRemota(id, "pc")) : ""}"></div>
      </div>
      <div class="obra-tel">${barraEstado()}<div class="obra-pantalla">
        <img src="/images/movil/${id}.webp" alt="" loading="lazy" decoding="async" data-inicial="${inicial}" data-respaldo="${tieneLink ? escapeHtml(capturaRemota(id, "movil")) : ""}" draggable="false">
      </div></div>
      <div class="obra-datos">
        <span class="mono">${String(i + 1).padStart(2, "0")}</span>
        <span class="obra-titulo">${titulo}</span>
        <span class="obra-cat">${etq}</span>
        <span class="obra-desc">${escapeHtml(p.description || "")}</span>
      </div>
    ${tieneLink ? "</a>" : "</article>"}`;
}

/**
 * Respaldo para un proyecto recién cargado desde el panel, que todavía no
 * tiene su archivo en public/images/pc|movil: la foto la saca /api/captura.
 * Las capturas propias siguen siendo las primeras.
 */
const capturaRemota = (id, tipo) => `/api/captura?id=${id}&t=${tipo}`;

/** Sin captura: primero la remota y, si tampoco hay, la inicial del proyecto. */
export function inicialSiFalta(raiz) {
  raiz.querySelectorAll("img[data-inicial]").forEach((img) => {
    const alFallar = () => {
      const respaldo = img.dataset.respaldo;
      if (respaldo) {
        delete img.dataset.respaldo;
        img.addEventListener("error", alFallar, { once: true });
        img.src = respaldo;
        return;
      }
      const div = document.createElement("div");
      div.className = "obra-inicial";
      div.textContent = img.dataset.inicial;
      img.replaceWith(div);
    };
    img.addEventListener("error", alFallar, { once: true });
  });
}

/**
 * Los trabajos de la home: TODOS los marcados «en la portada» desde el panel,
 * en el orden de la lista; si son menos de 5, se completa con los siguientes.
 */
export function dePortada(proyectos) {
  const marcados = proyectos.filter((p) => p.isFeatured);
  return [...marcados, ...proyectos.filter((p) => !p.isFeatured)]
    .slice(0, Math.max(MINIMO_PORTADA, marcados.length));
}

export function pintarTrabajos(proyectos) {
  const pista = document.getElementById("trabajos-pista");
  const cuenta = document.getElementById("trabajos-cuenta");
  if (!pista) return;
  const lista = dePortada(proyectos);
  const resto = Math.max(0, proyectos.length - lista.length);
  pista.innerHTML = lista.map(tarjeta).join("") + `
    <a class="obra obra-todas" href="/proyectos" data-i="${lista.length}" aria-label="Ver los ${proyectos.length} proyectos">
      <div class="obra-tel">${barraEstado()}<div class="obra-pantalla obra-todas-pantalla">
        <b>${proyectos.length}</b><span>proyectos publicados</span>
        <em class="boton boton-senal">Ver todas</em>
      </div></div>
    </a>
    <div class="obra-final">
      <p>${resto ? `Y ${resto} más.` : "Esos son todos, por ahora."}</p>
      <a class="boton boton-borde" href="/proyectos">Ver los ${proyectos.length} proyectos</a>
    </div>`;
  pista.setAttribute("aria-busy", "false");
  if (cuenta) cuenta.textContent = `${proyectos.length} proyectos publicados`;
  inicialSiFalta(pista);
  rueda(pista, lista, proyectos.length);
}

const esCelular = () => window.matchMedia("(max-width: 860px)").matches;
const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------ PC ------------------------------ */
export function iniciarGaleria() {
  const alto = document.getElementById("trabajos-alto");
  const pista = document.getElementById("trabajos-pista");
  if (!alto || !pista) return;
  let recorrido = 0;

  const medir = () => {
    if (esCelular()) { alto.style.height = ""; pista.style.transform = ""; return; }
    recorrido = Math.max(0, pista.scrollWidth - window.innerWidth);
    alto.style.height = `${window.innerHeight + recorrido}px`;
  };

  let ultimoY = window.scrollY, inclinacion = 0, raf = 0;
  const cuadro = () => {
    raf = 0;
    if (esCelular()) return;
    const r = alto.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    const p = total > 0 ? Math.max(0, Math.min(1, -r.top / total)) : 0;
    const vel = window.scrollY - ultimoY;
    ultimoY = window.scrollY;
    const objetivo = quieto() ? 0 : Math.max(-4, Math.min(4, vel * 0.08));
    inclinacion += (objetivo - inclinacion) * 0.15;
    pista.style.transform = `translate3d(${(-p * recorrido).toFixed(1)}px,0,0) skewX(${(-inclinacion).toFixed(2)}deg)`;
    if (Math.abs(inclinacion) > 0.05) raf = requestAnimationFrame(cuadro);
  };
  const pedir = () => { if (!raf) raf = requestAnimationFrame(cuadro); };

  window.addEventListener("scroll", pedir, { passive: true });
  window.addEventListener("resize", () => { medir(); pedir(); }, { passive: true });
  new ResizeObserver(() => { medir(); pedir(); }).observe(pista);
  medir();
  pedir();
}

/* ---------------------------- Celular ---------------------------- */
const ICONO = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg>`;

let escuchas = null;   // los eventos de la rueda dibujada ahora

function rueda(pista, lista, total) {
  // Si se vuelve a dibujar (llegó una lista más nueva), se sueltan los
  // eventos de la rueda anterior: si no, quedarían dos moviéndose a la vez.
  escuchas?.abort();
  escuchas = new AbortController();
  const { signal } = escuchas;
  const pie = document.getElementById("rueda-pie");
  const cartas = [...pista.querySelectorAll(".obra")];
  const n = cartas.length;
  if (!pie || !n) return;
  // Datos de cada carta para el texto de abajo (la última es «Ver todas»).
  const datos = [...lista.map((p) => ({ titulo: p.title || "", cat: etiqueta(p.category) })),
    { titulo: `${total} proyectos publicados`, cat: "Tocá para ver todas" }];

  pie.innerHTML = `
    <div class="rueda-info"><span class="mono" id="rueda-num"></span><b id="rueda-titulo"></b><span id="rueda-cat"></span></div>
    <div class="rueda-botones">
      <button type="button" id="rueda-ant" aria-label="Trabajo anterior">${ICONO("M15 6l-6 6 6 6")}</button>
      <a class="boton boton-borde" href="/proyectos">Ver los ${total} proyectos</a>
      <button type="button" id="rueda-sig" aria-label="Trabajo siguiente">${ICONO("M9 6l6 6-6 6")}</button>
    </div>`;
  const $ = (id) => document.getElementById(id);

  // La rueda es infinita: pos crece o baja sin tope y cada carta se ubica
  // en la vuelta más cercana. Después de la última viene otra vez la primera.
  const modulo = (x) => ((x % n) + n) % n;
  const distancia = (i, p) => { let d = modulo(i - p); if (d > n / 2) d -= n; return d; };
  let pos = 0, meta = 0, raf = 0, actual = -1;

  const pintar = () => {
    if (!esCelular()) { cartas.forEach((c) => { c.style.cssText = ""; }); return; }
    cartas.forEach((c, i) => {
      const d = distancia(i, pos), a = Math.abs(d);
      c.style.transform = `rotate(${(d * 12).toFixed(2)}deg) scale(${Math.max(0.7, 1 - a * 0.14).toFixed(3)})`;
      // Solo se ven la del medio y una a cada lado: las de más afuera
      // asomaban giradas por debajo, como cartas rotas.
      c.style.opacity = a > 1.4 ? "0" : String(1 - Math.min(a, 1.4) * 0.35);
      c.style.zIndex = String(100 - Math.round(a * 10));
      c.style.filter = a > 0.4 ? `brightness(${(1 - Math.min(a, 2) * 0.28).toFixed(2)})` : "";
      c.style.pointerEvents = a > 1.4 ? "none" : "";
    });
    const i = modulo(Math.round(pos));
    if (i !== actual) {
      actual = i;
      $("rueda-num").textContent = `${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
      $("rueda-titulo").textContent = datos[i].titulo;
      $("rueda-cat").textContent = datos[i].cat;
    }
  };

  const animar = () => {
    raf = 0;
    pos += (meta - pos) * (quieto() ? 1 : 0.16);
    if (Math.abs(meta - pos) < 0.001) pos = meta;
    pintar();
    if (pos !== meta) raf = requestAnimationFrame(animar);
  };
  const ir = (destino) => { meta = destino; if (!raf) raf = requestAnimationFrame(animar); };

  $("rueda-ant").addEventListener("click", () => ir(Math.round(meta) - 1));
  $("rueda-sig").addEventListener("click", () => ir(Math.round(meta) + 1));

  // Arrastre con el dedo (el scroll vertical lo sigue manejando el navegador).
  let x0 = 0, p0 = 0, movio = false, arrastrando = false, ultX = 0, ultT = 0, vel = 0;
  const ancho = () => cartas[0].offsetWidth || 220;
  pista.addEventListener("pointerdown", (e) => {
    if (!esCelular() || e.button > 0) return;
    arrastrando = true; movio = false;
    x0 = ultX = e.clientX; ultT = performance.now(); p0 = pos; vel = 0;
    cancelAnimationFrame(raf); raf = 0;
  }, { signal });
  window.addEventListener("pointermove", (e) => {
    if (!arrastrando) return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 6) movio = true;
    const t = performance.now();
    vel = (e.clientX - ultX) / Math.max(1, t - ultT);
    ultX = e.clientX; ultT = t;
    pos = meta = p0 - dx / (ancho() * 0.85);
    pintar();
  }, { passive: true, signal });
  const soltar = () => {
    if (!arrastrando) return;
    arrastrando = false;
    ir(Math.round(pos - vel * 2.2));
  };
  window.addEventListener("pointerup", soltar, { signal });
  window.addEventListener("pointercancel", soltar, { signal });

  // Un toque: si se arrastró, no abre nada; si es una carta de costado, la trae.
  pista.addEventListener("click", (e) => {
    if (!esCelular()) return;
    const carta = e.target.closest(".obra");
    if (!carta) return;
    const d = distancia(Number(carta.dataset.i), pos);
    if (movio || Math.abs(d) > 0.5) { e.preventDefault(); e.stopPropagation(); if (!movio) ir(Math.round(pos + d)); }
  }, { capture: true, signal });

  window.addEventListener("resize", pintar, { passive: true, signal });
  pintar();
}
