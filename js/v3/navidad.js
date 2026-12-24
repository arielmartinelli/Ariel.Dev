/**
 * navidad.js — decoraciones de las fiestas (lo carga fiestas.js según la fecha).
 *
 * Guirnalda de luces bajo el encabezado, gorrito en el logo, saludo en la
 * portada y nieve liviana en la portada y en el contacto. Todo es decorativo:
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
  // Va flotando sobre el título, así no mueve nada de lugar; fuera del
  // encabezado para el lector de pantalla y para Google.
  titulo.insertAdjacentHTML("afterbegin", `<span class="nav-saludo mono" aria-hidden="true"><i></i>${texto}</span>`);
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

export function decorar() {
  document.documentElement.classList.add("navidad");
  const cel = matchMedia("(max-width: 860px)").matches;
  gorrito();
  guirnalda();
  saludo();
  nieve(document.querySelector(".hero"), cel ? 12 : 24);
  nieve(document.querySelector(".contacto, .cierre"), cel ? 14 : 28);
}
