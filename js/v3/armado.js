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
 *   3 En línea    → la foto de fondo
 *
 * Mientras se escribe el código, la página sube desde abajo y lo va tapando.
 */

// La página de ejemplo, ya coloreada. Texto nuestro, no de la base: es
// seguro armarlo como HTML.
const LINEAS = [
  '<span class="tk-com">&lt;!-- Refugio Quebrada --&gt;</span>',
  '<span class="tk-tag">&lt;header&gt;</span>',
  '  <span class="tk-tag">&lt;a</span> <span class="tk-at">class</span>=<span class="tk-str">"logo"</span><span class="tk-tag">&gt;</span>Refugio Quebrada<span class="tk-tag">&lt;/a&gt;</span>',
  '  <span class="tk-tag">&lt;nav&gt;</span>Cabañas · Fotos · Cómo llegar<span class="tk-tag">&lt;/nav&gt;</span>',
  '<span class="tk-tag">&lt;/header&gt;</span>',
  '<span class="tk-tag">&lt;main</span> <span class="tk-at">class</span>=<span class="tk-str">"hero"</span><span class="tk-tag">&gt;</span>',
  '  <span class="tk-tag">&lt;img</span> <span class="tk-at">src</span>=<span class="tk-str">"rio.webp"</span> <span class="tk-at">alt</span>=<span class="tk-str">""</span><span class="tk-tag">&gt;</span>',
  '  <span class="tk-tag">&lt;small&gt;</span>Cabañas · Traslasierra<span class="tk-tag">&lt;/small&gt;</span>',
  '  <span class="tk-tag">&lt;h1&gt;</span>Despertate frente',
  '      al río.<span class="tk-tag">&lt;/h1&gt;</span>',
  '  <span class="tk-tag">&lt;p&gt;</span>Tres cabañas con pileta',
  '     y fogón.<span class="tk-tag">&lt;/p&gt;</span>',
  '  <span class="tk-tag">&lt;a</span> <span class="tk-at">href</span>=<span class="tk-str">"wa.me/…"</span> <span class="tk-at">class</span>=<span class="tk-str">"btn"</span><span class="tk-tag">&gt;</span>',
  '    Reservar fechas',
  '  <span class="tk-tag">&lt;/a&gt;</span>',
  '<span class="tk-tag">&lt;/main&gt;</span>',
  '<span class="tk-com">$ deploy → refugioquebrada.com.ar ✓</span>',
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


  const esCelular = () => window.matchMedia("(max-width: 860px)").matches;

  const pintar = (p) => {
    const cel = esCelular();
    // Celular: no hay código. La página entra en blanco desde abajo apenas
    // llega la sección (primer 12 % del recorrido) y después se arma por
    // pasos. En PC sube más despacio y va tapando el código; los 4 pasos
    // ocupan el 72 % del recorrido y en el resto (con la sección todavía
    // fija) el código se va y la página terminada toma su lugar, más grande.
    const vacia = cel && p < 0.14;
    const q = cel ? Math.max(0, (p - 0.14) / 0.86) : Math.min(1, p / 0.72);
    seccion.classList.toggle("armado-final", !cel && p > 0.8);
    const escritas = Math.round(Math.min(1, q * 1.15) * lineas.length);
    lineas.forEach((li, i) => {
      li.classList.toggle("escrita", i < escritas);
      li.classList.toggle("cursor", i === escritas - 1 && q < 0.98);
    });
    const etapa = q < 0.25 ? 0 : q < 0.5 ? 1 : q < 0.75 ? 2 : 3;
    vista.toggleAttribute("data-vacia", vacia);
    if (vista.dataset.etapa !== String(etapa)) vista.dataset.etapa = String(etapa);
    pasos.forEach((li, i) => li.classList.toggle("activo", i === etapa));
    // La página sube desde abajo y va tapando el código; el código se
    // aleja un poco. (PC y celular; el CSS decide cuánto recorre.)
    const sube = cel ? Math.max(0, Math.min(1, p / 0.12)) : Math.max(0, Math.min(1, (q - 0.05) / 0.75));
    const e = 1 - Math.pow(1 - sube, 3);
    seccion.style.setProperty("--ep", e.toFixed(3));
    // Barrita de progreso de cada paso
    pasos.forEach((li, i) => li.style.setProperty("--k", Math.max(0, Math.min(1, q * 4 - i)).toFixed(3)));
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
