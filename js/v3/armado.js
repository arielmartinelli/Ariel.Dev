/**
 * armado.js — «Del código a tu pantalla».
 *
 * Una escena fija (position: sticky) que avanza con el scroll: a la izquierda
 * el código de una página de ejemplo se escribe línea por línea; a la
 * derecha esa misma página se arma en cuatro etapas:
 *
 *   0 Estructura  → cajas punteadas (el esqueleto)
 *   1 Contenido   → aparecen los textos reales
 *   2 Diseño      → colores, botón, tipografía
 *   3 En línea    → imagen y el aviso «Publicada»
 *
 * Mientras se escribe el código, la página sube desde abajo y lo va tapando.
 */

// La página de ejemplo, ya coloreada. Texto nuestro, no de la base: es
// seguro armarlo como HTML.
const LINEAS = [
  '<span class="tk-com">&lt;!-- Panadería Lumbre --&gt;</span>',
  '<span class="tk-tag">&lt;header&gt;</span>',
  '  <span class="tk-tag">&lt;a</span> <span class="tk-at">class</span>=<span class="tk-str">"logo"</span><span class="tk-tag">&gt;</span>Lumbre<span class="tk-tag">&lt;/a&gt;</span>',
  '  <span class="tk-tag">&lt;nav&gt;</span>Pan · Pedidos · Local<span class="tk-tag">&lt;/nav&gt;</span>',
  '<span class="tk-tag">&lt;/header&gt;</span>',
  '<span class="tk-tag">&lt;main</span> <span class="tk-at">class</span>=<span class="tk-str">"hero"</span><span class="tk-tag">&gt;</span>',
  '  <span class="tk-tag">&lt;h1&gt;</span>Pan de masa madre,',
  '      todos los días.<span class="tk-tag">&lt;/h1&gt;</span>',
  '  <span class="tk-tag">&lt;p&gt;</span>Pedilo antes de las 20 y',
  '     lo retirás a la mañana.<span class="tk-tag">&lt;/p&gt;</span>',
  '  <span class="tk-tag">&lt;a</span> <span class="tk-at">href</span>=<span class="tk-str">"wa.me/…"</span> <span class="tk-at">class</span>=<span class="tk-str">"btn"</span><span class="tk-tag">&gt;</span>',
  '    Hacer mi pedido',
  '  <span class="tk-tag">&lt;/a&gt;</span>',
  '  <span class="tk-tag">&lt;img</span> <span class="tk-at">src</span>=<span class="tk-str">"hogaza.webp"</span> <span class="tk-at">alt</span>=<span class="tk-str">""</span><span class="tk-tag">&gt;</span>',
  '<span class="tk-tag">&lt;/main&gt;</span>',
  '<span class="tk-com">/* --color: #6366f1; --fondo: #f4efe4 */</span>',
  '<span class="tk-com">$ deploy → lumbre-panaderia.com.ar ✓</span>',
];

export function iniciarArmado() {
  const seccion = document.getElementById("armado");
  const lista = document.getElementById("editor-lineas");
  const vista = document.getElementById("vista");
  const pasos = [...document.querySelectorAll("#armado-pasos li")];
  if (!seccion || !lista || !vista) return;

  // Un solo <span> por línea: el <li> es una grilla (número | código) y sin
  // envoltorio cada token caía en su propia celda.
  lista.innerHTML = LINEAS.map((l) => `<li><span>${l}</span></li>`).join("");
  const lineas = [...lista.children];

  // La "foto" de la hogaza: un degradé, para no cargar una imagen más.
  const img = document.getElementById("vista-img");
  if (img) img.style.background =
    "radial-gradient(circle at 40% 38%, #e9b36a 0 22%, #c47a35 38%, #7a3f17 62%, #2d1609 100%)";

  const pintar = (p) => {
    const escritas = Math.round(Math.min(1, p * 1.15) * lineas.length);
    lineas.forEach((li, i) => {
      li.classList.toggle("escrita", i < escritas);
      li.classList.toggle("cursor", i === escritas - 1 && p < 0.98);
    });
    const etapa = p < 0.25 ? 0 : p < 0.5 ? 1 : p < 0.75 ? 2 : 3;
    if (vista.dataset.etapa !== String(etapa)) vista.dataset.etapa = String(etapa);
    pasos.forEach((li, i) => li.classList.toggle("activo", i === etapa));
    // La página sube desde abajo y va tapando el código; el código se
    // aleja un poco. (PC y celular; el CSS decide cuánto recorre.)
    const sube = Math.max(0, Math.min(1, (p - 0.05) / 0.7));
    const e = 1 - Math.pow(1 - sube, 3);
    seccion.style.setProperty("--ep", e.toFixed(3));
    // Barrita de progreso de cada paso
    pasos.forEach((li, i) => li.style.setProperty("--k", Math.max(0, Math.min(1, p * 4 - i)).toFixed(3)));
  };

  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (quieto) { pintar(1); return; }

  // El progreso sale del scroll dentro de la sección (PC y celular).
  let ticking = false;
  const porScroll = () => {
    ticking = false;
    const r = seccion.getBoundingClientRect();
    const recorrido = r.height - window.innerHeight;
    const p = Math.max(0, Math.min(1, -r.top / recorrido));
    pintar(p);
  };
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(porScroll); } }, { passive: true });
  window.addEventListener("resize", porScroll, { passive: true });
  porScroll();

}
