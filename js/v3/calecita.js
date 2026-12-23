/**
 * calecita.js — los trabajos de la home en computadora, como una calecita 3D.
 *
 * Cada trabajo es una placa con espesor, parada en un círculo que se gira
 * arrastrando con el mouse o con las flechas de abajo. El scroll no la mueve:
 * solo baja la página. Al soltar, siempre queda una de frente. Tocar la de
 * frente abre el sitio; tocar otra la trae. La última lleva a /proyectos.
 *
 * En el celular no se dibuja: ahí van los teléfonos (rueda, en trabajos.js).
 */
import { escapeHtml, safeUrl } from "../security.js";
import { dePortada, etiqueta, inicialSiFalta } from "./trabajos.js";

const CAPAS = [-8, -5, -2, 1, 4, 7];   // el espesor: varias placas pegadas
const enPC = window.matchMedia("(min-width: 861px)");
const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
const flecha = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg>`;

let escuchas = null;

function placa(p, i) {
  const id = encodeURIComponent(String(p.id));
  const url = safeUrl(p.demoUrl);
  const abre = url && url !== "#";
  const titulo = escapeHtml(p.title);
  const img = `<img src="/images/pc/${id}.webp" alt="" decoding="async" draggable="false"
    data-inicial="${escapeHtml((p.title || "?").trim().charAt(0).toUpperCase())}"
    data-respaldo="${abre ? `/api/captura?id=${id}&amp;t=pc` : ""}">`;
  return `<a class="placa" data-i="${i}" draggable="false" ${abre ? `href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"` : ""} aria-label="${titulo}: abrir el sitio">
    ${CAPAS.map((z) => `<i style="transform:translateZ(${z}px)"></i>`).join("")}
    <span class="placa-cara">${img}</span>
    <span class="placa-cara placa-dorso">${img}</span>
  </a>`;
}

/** La última placa: el acceso a la lista completa. */
const placaTodos = (total, i) => `<a class="placa placa-todos" data-i="${i}" draggable="false" href="/proyectos" aria-label="Ver todos los proyectos">
    ${CAPAS.map((z) => `<i style="transform:translateZ(${z}px)"></i>`).join("")}
    ${["", " placa-dorso"].map((c) => `<span class="placa-cara${c}"><span class="placa-todos-texto"><small>${total} proyectos</small><b>Ver todos los proyectos</b>${flecha("M5 12h14M13 6l6 6-6 6")}</span></span>`).join("")}
  </a>`;

export function calecita(proyectos) {
  const seccion = document.getElementById("trabajos");
  const cabeza = seccion?.querySelector(".trabajos-cabeza");
  if (!cabeza) return;
  escuchas?.abort();
  escuchas = new AbortController();
  const { signal } = escuchas;
  // En el celular no se arma, así no baja las capturas grandes. Si la ventana
  // se agranda, se arma en ese momento.
  if (!enPC.matches) {
    enPC.addEventListener("change", () => calecita(proyectos), { signal });
    return;
  }

  const lista = dePortada(proyectos);
  const n = lista.length + 1;
  seccion.querySelector(".calecita")?.remove();
  const caja = document.createElement("div");
  caja.className = "calecita";
  caja.innerHTML = `
    <div class="calecita-escena"><div class="calecita-piso"><div class="calecita-aro">${lista.map(placa).join("")}${placaTodos(proyectos.length, n - 1)}</div></div></div>
    <div class="calecita-pie">
      <div class="calecita-info" aria-live="polite"><span class="mono"></span><b></b><span></span></div>
      <div class="calecita-botones">
        <button type="button" aria-label="Trabajo anterior">${flecha("M15 6l-6 6 6 6")}</button>
        <button type="button" aria-label="Trabajo siguiente">${flecha("M9 6l6 6-6 6")}</button>
        <a class="boton boton-borde" href="/proyectos">Ver los ${proyectos.length} proyectos</a>
      </div>
    </div>`;
  cabeza.after(caja);
  inicialSiFalta(caja);

  const escena = caja.querySelector(".calecita-escena");
  const piso = caja.querySelector(".calecita-piso");
  const aro = caja.querySelector(".calecita-aro");
  const placas = [...aro.children];
  const [num, titulo, cat] = caja.querySelector(".calecita-info").children;
  const [ant, sig] = caja.querySelectorAll("button");
  const paso = 360 / n;
  const modulo = (x) => ((x % n) + n) % n;

  let pos = 0, meta = 0, actual = -1, raf = 0;
  let mx = 0, my = 0, px = 0, py = 0;            // el mouse inclina apenas el piso
  let arrastra = false, movio = false, x0 = 0, m0 = 0;

  const medir = () => {
    if (!enPC.matches) return;
    const w = placas[0].offsetWidth;
    const radio = Math.max(w * 0.72, (w / 2 / Math.tan(Math.PI / n)) * 1.16);
    piso.style.setProperty("--radio", `${radio.toFixed(0)}px`);
    placas.forEach((c, i) => { c.style.transform = `rotateY(${(i * paso).toFixed(3)}deg) translateZ(${radio.toFixed(1)}px)`; });
  };

  const pintar = () => {
    aro.style.transform = `rotateY(${(-pos * paso).toFixed(3)}deg)`;
    piso.style.setProperty("--ix", `${(-2 - py * 2).toFixed(2)}deg`);
    piso.style.setProperty("--iy", `${(px * 5).toFixed(2)}deg`);
    placas.forEach((c, i) => {
      // 1 de frente, 0 en el fondo: las de atrás quedan más oscuras.
      const frente = (Math.cos(((i - pos) * paso * Math.PI) / 180) + 1) / 2;
      c.style.setProperty("--sombra", (0.72 * (1 - frente)).toFixed(3));
    });
    const i = modulo(Math.round(pos));
    if (i === actual) return;
    actual = i;
    placas.forEach((c, k) => { c.classList.toggle("de-frente", k === i); c.tabIndex = k === i ? 0 : -1; });
    num.textContent = `${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
    titulo.textContent = lista[i] ? lista[i].title || "" : "Todos los proyectos";
    cat.textContent = lista[i] ? etiqueta(lista[i].category) : `${proyectos.length} publicados`;
  };

  const cuadro = () => {
    raf = 0;
    const k = quieto.matches ? 1 : arrastra ? 0.35 : 0.1;
    pos += (meta - pos) * k;
    if (Math.abs(meta - pos) < 0.0008) pos = meta;
    px += (mx - px) * 0.07; py += (my - py) * 0.07;
    pintar();
    if (pos !== meta || Math.abs(mx - px) + Math.abs(my - py) > 0.004) pedir();
  };
  const pedir = () => { if (!raf && enPC.matches) raf = requestAnimationFrame(cuadro); };
  const ir = (d) => { meta = Math.round(meta) + d; pedir(); };

  ant.addEventListener("click", () => ir(-1));
  sig.addEventListener("click", () => ir(1));
  window.addEventListener("resize", () => { medir(); pedir(); }, { passive: true, signal });

  escena.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    arrastra = true; movio = false; x0 = e.clientX; m0 = meta;
  });
  window.addEventListener("pointermove", (e) => {
    if (arrastra) {
      const dx = e.clientX - x0;
      if (Math.abs(dx) > 6) { movio = true; escena.classList.add("arrastrando"); }
      meta = m0 - dx / (placas[0].offsetWidth * 0.75);
      pedir();
    } else if (!quieto.matches && escena.contains(e.target)) {
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
      pedir();
    }
  }, { passive: true, signal });
  const soltar = () => {
    if (!arrastra) return;
    arrastra = false; escena.classList.remove("arrastrando"); ir(0);
  };
  window.addEventListener("pointerup", soltar, { signal });
  window.addEventListener("pointercancel", soltar, { signal });

  aro.addEventListener("click", (e) => {
    const c = e.target.closest(".placa");
    if (!c) return;
    let d = modulo(Number(c.dataset.i) - Math.round(meta));
    if (d > n / 2) d -= n;
    if (movio || d) { e.preventDefault(); if (!movio) ir(d); }
  });

  medir();
  pintar();
}
