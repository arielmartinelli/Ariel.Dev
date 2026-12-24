/**
 * navidad.js — decoraciones de las fiestas (lo carga fiestas.js según la fecha).
 *
 * Guirnalda de luces bajo el encabezado, gorrito en el logo, saludo en la
 * portada, nieve liviana en la portada y en el contacto, gorritos en las
 * reseñas (navidad.css) y la página de ejemplo de «Así se arma una página»
 * convertida en la del Polo Norte. Todo es decorativo:
 * no recibe clics y los lectores de pantalla lo saltean.
 */
import "../../css/navidad.css";

const COLORES = ["#d6403a", "#f0b429", "#2f8a5b", "#6366f1"];

const GORRITO = `<svg class="nav-gorrito" viewBox="0 0 32 24" aria-hidden="true">
  <path d="M4 18C6 7 14 1 22 4c4 1.500 6 5 6.500 9-3-3-5-3.500-6.500-3 1 3 2 5 2.500 8z" fill="#d6403a"/>
  <rect x="1.500" y="16" width="25" height="6.500" rx="3.250" fill="#fff" stroke="#8f8a7e" stroke-width="1"/>
  <circle cx="28.300" cy="14.500" r="3.200" fill="#fff" stroke="#8f8a7e" stroke-width="1"/>
</svg>`;

function gorrito() {
  document.querySelectorAll(".marca").forEach((marca) => {
    const texto = [...marca.childNodes].find((n) => n.nodeType === 3 && n.data.startsWith("Ariel"));
    if (!texto) return;
    texto.data = texto.data.slice(1);
    const a = document.createElement("span");
    a.className = "nav-letra";
    a.innerHTML = `A${GORRITO}`;
    texto.before(a);
  });
}

/** Luces colgadas en ondas, del ancho exacto de la pantalla. */
function dibujarGuirnalda(caja) {
  const ancho = document.documentElement.clientWidth;
  const pc = ancho > 860;
  const ondas = Math.max(3, Math.round(ancho / (pc ? 180 : 125)));
  const w = ancho / ondas, caida = pc ? 20 : 15, porOnda = pc ? 5 : 4;
  let cable = "M0 0", luces = "", bolas = "", n = 0;
  for (let i = 0; i < ondas; i++) {
    const x = i * w;
    cable += ` Q${x + w / 2} ${caida * 2} ${x + w} 0`;
    for (let j = 0; j < porOnda; j++, n++) {
      const t = (j + 0.5) / porOnda;
      const lx = x + w * t, ly = 4 * caida * t * (1 - t);
      luces += `<g transform="translate(${lx.toFixed(1)} ${ly.toFixed(1)}) rotate(${((0.5 - t) * 24).toFixed(0)})">
        <rect x="-2" y="-1" width="4" height="4" rx="1" fill="#3a3a35"/>
        <g class="nav-luz" style="--c:${COLORES[n % 4]};--d:${(((n * 7) % 11) * -0.23).toFixed(2)}s;--dur:${(1.5 + ((n * 5) % 7) * 0.17).toFixed(2)}s">
          <path d="M-2.600 3C-5 7-3 12 0 13 3 12 5 7 2.600 3z"/>
          <g class="nav-brillo"><circle cy="8" r="11" opacity=".16"/><circle cy="8" r="7.500" opacity=".28"/><path d="M-2.600 3C-5 7-3 12 0 13 3 12 5 7 2.600 3z"/></g></g></g>`;
    }
  }
  // En la computadora, tres bolas a la derecha: el título ocupa la izquierda.
  if (pc) {
    [[ondas - 1, 118, 19, 0], [ondas - 2, 66, 14, 1], [ondas - 3, 92, 11, 2]].forEach(([i, largo, r, c], k) => {
      bolas += `<g class="nav-bola" style="--d:${k * -1.3}s;transform-origin:${i * w}px 0">
        <path d="M${i * w} 0V${largo}" stroke="#0e0e0c" stroke-opacity=".35"/>
        <rect x="${i * w - 4}" y="${largo - 2}" width="8" height="6" rx="1.500" fill="#c9971c"/>
        <circle cx="${i * w}" cy="${largo + 3 + r}" r="${r}" fill="${COLORES[c]}"/>
        <path d="M${i * w - r * 0.600} ${largo + 3 + r * 0.750}a${r * 0.700} ${r * 0.700} 0 0 1 ${r * 0.400}-${r * 0.400}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/></g>`;
    });
  }
  caja.innerHTML = `<svg width="${ancho}" height="180" viewBox="0 0 ${ancho} 180">${bolas}<path d="${cable}" fill="none" stroke="#3a3a35" stroke-width="1.500"/>${luces}</svg>`;
}

function guirnalda() {
  const cabecera = document.querySelector(".cabecera");
  if (!cabecera) return;
  const caja = document.createElement("div");
  caja.className = "nav-guirnalda";
  caja.setAttribute("aria-hidden", "true");
  cabecera.append(caja);
  let ancho = 0;
  const medir = () => {
    if (ancho === document.documentElement.clientWidth) return;
    ancho = document.documentElement.clientWidth;
    dibujarGuirnalda(caja);
  };
  medir();
  addEventListener("resize", medir, { passive: true });
  // Solo arriba de todo: al bajar se guarda para no tapar el contenido.
  const guardar = () => caja.classList.toggle("guardada", scrollY > 80);
  guardar();
  addEventListener("scroll", guardar, { passive: true });
}

function saludo() {
  const titulo = document.getElementById("titulo-hero");
  if (!titulo) return;
  const [anio, mes, dia] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Cordoba" })
    .format(new Date()).split("-").map(Number);
  const texto = mes === 1 ? `Feliz ${anio}` : dia <= 25 ? "Feliz Navidad" : "Felices fiestas";
  // Va flotando sobre el título, así no mueve nada de lugar; el texto
  // lo pone el CSS, para que Google no lo lea como parte del título.
  titulo.insertAdjacentHTML("afterbegin", `<span class="nav-saludo mono" aria-hidden="true" data-texto="${texto}"><i></i></span>`);
}

function nieve(donde, cantidad) {
  if (!donde || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const caja = document.createElement("div");
  caja.className = "nav-nieve";
  caja.setAttribute("aria-hidden", "true");
  const azar = (a, b) => a + Math.random() * (b - a);
  caja.innerHTML = Array.from({ length: cantidad }, (_, i) => {
    const dur = azar(11, 22);
    return `<i style="left:${((i + Math.random()) / cantidad * 100).toFixed(1)}%;--t:${azar(4, 9).toFixed(1)}px;--dur:${dur.toFixed(1)}s;--d:${azar(-dur, 0).toFixed(1)}s;--x:${azar(-50, 50).toFixed(0)}px;--o:${azar(0.45, 0.9).toFixed(2)}"></i>`;
  }).join("");
  donde.classList.add("con-nieve");
  donde.append(caja);
  // Fuera de pantalla queda en pausa.
  new IntersectionObserver(([e]) => caja.classList.toggle("quieta", !e.isIntersecting)).observe(donde);
}

/* ---------- «Así se arma una página»: la del taller de Papá Noel ---------- */
const tag = (t) => `<span class="tk-tag">${t}</span>`;
const at = (n, v) => ` <span class="tk-at">${n}</span>=<span class="tk-str">"${v}"</span>`;
const com = (t) => `<span class="tk-com">${t}</span>`;

// Mismos 17 renglones que la página de siempre (armado.js): se cambia el
// texto de cada uno y la animación sigue igual.
const CODIGO = [
  com("&lt;!-- Taller de Papá Noel --&gt;"),
  tag("&lt;header&gt;"),
  `  ${tag("&lt;a")}${at("class", "logo")}${tag("&gt;")}Polo Norte${tag("&lt;/a&gt;")}`,
  `  ${tag("&lt;nav&gt;")}Cartas · Taller · Trineo${tag("&lt;/nav&gt;")}`,
  tag("&lt;/header&gt;"),
  `${tag("&lt;main")}${at("class", "hero")}${tag("&gt;")}`,
  `  ${tag("&lt;img")}${at("src", "polo-norte.svg")}${at("alt", "")}${tag("&gt;")}`,
  `  ${tag("&lt;small&gt;")}Taller oficial · Polo Norte${tag("&lt;/small&gt;")}`,
  `  ${tag("&lt;h1&gt;")}Mandale tu carta`,
  `      a Papá Noel.${tag("&lt;/h1&gt;")}`,
  `  ${tag("&lt;p&gt;")}Los duendes preparan`,
  `     los regalos.${tag("&lt;/p&gt;")}`,
  `  ${tag("&lt;a")}${at("href", "/carta")}${at("class", "btn")}${tag("&gt;")}`,
  "    Escribir mi carta",
  `  ${tag("&lt;/a&gt;")}`,
  tag("&lt;/main&gt;"),
  com("$ deploy → tallerdenoel.polo ✓"),
];

const pino = (x, y, e, c) => `<g transform="translate(${x} ${y}) scale(${e})"><path d="M-4 0h8v12h-8z" fill="#3b2a24"/>
  <path d="M0-92 24-54H12L34-26H18L42 2h-84l24-28h-16l22-28h-12z" fill="${c}"/>
  <path d="M0-92 13-71C6-74 2-66-3-70-7-73-10-71-13-71zM-20-34C-12-40-6-30 2-35 9-40 14-32 27-35L34-26H18l3 4H-22l4-4h-16z" fill="#e8f0fb"/></g>`;

function escena() {
  const estrellas = Array.from({ length: 46 }, (_, i) =>
    `<circle cx="${(i * 173) % 800}" cy="${(i * 97) % 270}" r="${i % 5 ? 1.1 : 1.9}" opacity="${0.35 + (i % 4) * 0.18}"/>`).join("");
  const copos = Array.from({ length: 26 }, (_, i) =>
    `<circle class="polo-copo" cx="${(i * 211) % 800}" cy="-10" r="${2 + (i % 3)}" style="--dur:${8 + (i % 5) * 1.7}s;--d:${-((i * 37) % 80) / 10}s"/>`).join("");
  return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="polo-cielo" x2="0" y2="1"><stop stop-color="#0b1633"/><stop offset=".62" stop-color="#2a4a86"/><stop offset="1" stop-color="#5c80b8"/></linearGradient>
      <linearGradient id="polo-aurora" x2="0" y2="1"><stop stop-color="#5ff0b5" stop-opacity="0"/><stop offset=".75" stop-color="#5ff0b5" stop-opacity=".5"/><stop offset="1" stop-color="#8b8bff" stop-opacity="0"/></linearGradient>
      <linearGradient id="polo-nieve" x2="0" y2="1"><stop stop-color="#dfeafa"/><stop offset=".35" stop-color="#7f9fce"/><stop offset="1" stop-color="#1a2f57"/></linearGradient>
      <radialGradient id="polo-luz"><stop stop-color="#ffcf6b" stop-opacity=".75"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="800" height="600" fill="url(#polo-cielo)"/>
    <g fill="#fff">${estrellas}</g>
    <path d="M-10 90C120 30 250 120 400 60S660 90 810 30V190C700 150 600 220 470 180S180 250-10 190z" fill="url(#polo-aurora)"/>
    <g transform="translate(20 62)"><circle cx="690" cy="92" r="30" fill="#fdf6df"/><circle cx="680" cy="84" r="5" fill="#ece1c0"/><circle cx="699" cy="103" r="7" fill="#ece1c0"/></g>
    <g transform="translate(0 -88)">
    <path d="M0 330 110 240l70 60 110-100 120 110 90-70 130 90 80-50 90 60v200H0z" fill="#3a5c98"/>
    <path d="M110 240l70 60-34-8-22 14-24-18-40 8zM290 200l120 110-52-24-30 16-34-30-40 20-36 0zM500 240l70 48-36-6-22 12-34-22z" fill="#b9cdec"/>
    <path d="M0 372C160 320 330 350 470 344S700 318 800 340V700H0z" fill="url(#polo-nieve)"/>
    ${pino(400, 356, 0.75, "#1d5a49")}${pino(442, 362, 1, "#174a3d")}${pino(768, 350, 1.15, "#174a3d")}${pino(728, 350, 0.8, "#1d5a49")}
    <circle cx="590" cy="332" r="120" fill="url(#polo-luz)"/>
    <g>
      <rect x="632" y="222" width="20" height="46" fill="#6b3328"/><rect x="628" y="216" width="28" height="10" rx="5" fill="#f3f8ff"/>
      <rect x="522" y="284" width="136" height="80" fill="#8a4531"/>
      <path d="M522 300h136M522 316h136M522 332h136M522 348h136" stroke="#6b3328" stroke-width="2"/>
      <path d="M506 290 590 222l84 68z" fill="#6b3328"/>
      <path d="M500 292C510 282 578 222 590 214c12 8 80 68 90 78 4 8-8 12-14 6-5-6-12-5-16 0-5 6-14 5-17-2-4-6-12-5-15 1-4 7-14 6-17-1-4-6-12-5-15 1-4 6-14 6-17-1-4-6-11-5-15 1-4 6-13 6-17 0-4-5-10-4-14 0-7 5-17 1-13-7z" fill="#f3f8ff"/>
      <rect x="577" y="318" width="28" height="46" rx="14" fill="#c23a34"/><circle cx="591" cy="334" r="7" fill="none" stroke="#2f8a5b" stroke-width="4"/><circle cx="599" cy="346" r="2" fill="#ffd36e"/>
      <g fill="#ffd36e"><rect x="536" y="316" width="28" height="26" rx="3"/><rect x="618" y="316" width="28" height="26" rx="3"/></g>
      <path d="M550 316v26M536 329h28M632 316v26M618 329h28" stroke="#6b3328" stroke-width="2.500"/>
      <path d="M534 344h32M616 344h32" stroke="#f3f8ff" stroke-width="5" stroke-linecap="round"/>
    </g>
    <g><rect x="479" y="268" width="12" height="102" rx="3" fill="#fff"/>
      <path d="M479 284l12-10v12l-12 10zM479 308l12-10v12l-12 10zM479 332l12-10v12l-12 10zM479 356l12-10v12l-12 10z" fill="#d6403a"/>
      <circle cx="485" cy="262" r="10" fill="#f0b429"/></g>
    </g>
    <g fill="#fff">${copos}</g>
  </svg>`;
}

function poloNorte() {
  const vista = document.getElementById("vista");
  const renglones = document.querySelectorAll("#editor-lineas > li > span");
  if (!vista || renglones.length !== CODIGO.length) return;
  renglones.forEach((r, i) => { r.innerHTML = CODIGO[i]; });
  const poner = (sel, texto) => { const e = vista.querySelector(sel); if (e) e.textContent = texto; };
  poner(".vista-barra span", "tallerdenoel.polo");
  poner(".vista-logo", "Polo Norte");
  ["Cartas", "Taller", "Trineo"].forEach((t, i) => poner(`.vista-links i:nth-child(${i + 1})`, t));
  poner(".vista-k", "Taller oficial · Polo Norte");
  poner(".vista-h", "Mandale tu carta a Papá Noel.");
  poner(".vista-p", "Los duendes preparan los regalos y el trineo los reparte en una noche.");
  poner(".vista-btn", "Escribir mi carta");
  vista.querySelector(".vista-foto").innerHTML = escena();
  vista.classList.add("polo");
}

export function decorar() {
  document.documentElement.classList.add("navidad");
  const cel = matchMedia("(max-width: 860px)").matches;
  gorrito();
  guirnalda();
  saludo();
  poloNorte();
  nieve(document.querySelector(".hero"), cel ? 12 : 24);
  nieve(document.querySelector(".contacto, .cierre"), cel ? 14 : 28);
}
