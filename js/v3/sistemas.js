/**
 * sistemas.js — /sistemas: ejemplos simulados de los sistemas propios.
 *
 * Nada de esto se conecta a ningún lado: son datos inventados que avanzan
 * solos mientras el ejemplo está a la vista. Con movimiento reducido queda
 * quieto en un paso que ya muestra el resultado.
 */
import { menu } from "./efectos.js";
import { fiestas } from "./fiestas.js";

const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
const uno = (raiz, sel) => raiz.querySelector(sel);

/** Repite pasos 0..n-1 solo cuando el ejemplo se ve. `muestra` es el paso inicial. */
function ciclo(raiz, n, ms, muestra, pintar) {
  let k = muestra, reloj = 0;
  pintar(k);
  if (quieto.matches) return;
  new IntersectionObserver(([e]) => {
    clearInterval(reloj);
    if (e.isIntersecting) reloj = setInterval(() => { k = (k + 1) % n; pintar(k); }, ms);
  }, { threshold: 0.35 }).observe(raiz);
}

function enviador(raiz) {
  const gente = [["Martina", "lunes", "10:30"], ["Joaquín", "lunes", "11:15"], ["Camila", "martes", "9:00"], ["Bruno", "martes", "16:45"], ["Sofía", "jueves", "18:00"]];
  const lista = uno(raiz, "ol"), chat = uno(raiz, ".env-globos");
  lista.innerHTML = gente.map(([n, d, h]) => `<li><i>${n[0]}</i><b>${n}</b><span>${d}, ${h}</span><em></em></li>`).join("");
  // Dos pasos por persona: escribiendo y enviado.
  ciclo(raiz, gente.length * 2, 1300, 5, (k) => {
    const i = Math.floor(k / 2), listo = k % 2 === 1, hechos = i + (listo ? 1 : 0);
    [...lista.children].forEach((li, j) => {
      li.className = j < hechos ? "hecho" : j === i ? "ahora" : "";
      uno(li, "em").textContent = j < hechos ? "Enviado" : j === i ? "Escribiendo" : "En espera";
    });
    uno(raiz, "[data-cuenta]").textContent = `${hechos} de ${gente.length}`;
    uno(raiz, ".env-progreso i").style.transform = `scaleX(${hechos / gente.length})`;
    const [n, d, h] = gente[i];
    chat.innerHTML = listo
      ? `<div class="globo">Hola <b>${n}</b>, te recuerdo tu turno del <b>${d}</b> a las <b>${h}</b>. Me confirmás?<small>✓✓</small></div>${i % 2 ? "" : '<div class="globo de-ellos">Sí, ahí estoy. Gracias!</div>'}`
      : '<div class="globo escribe"><i></i><i></i><i></i></div>';
  });
}

function buscador(raiz) {
  const busquedas = [
    ["Dentistas", "Córdoba", [["Consultorio Molar", "4,8", 92], ["Sonrisa Centro", "4,6", 84], ["Odonto Norte", "4,9", 71], ["Clínica Encía", "4,3", 58]]],
    ["Cabañas", "Mina Clavero", [["Cabañas El Molle", "4,9", 95], ["Río Quieto", "4,7", 88], ["La Pirca", "4,4", 69], ["Balcón Serrano", "4,5", 61]]],
  ];
  const pines = [[92, 118], [214, 92], [150, 208], [246, 176]];
  uno(raiz, ".pines").innerHTML = pines.map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 0C-14-16-13-34 0-34S14-16 0 0Z"/><circle cy="-22" r="5"/></g>`).join("");
  const marcas = [...raiz.querySelectorAll(".pines g")], lista = uno(raiz, ".bus-lista");
  // Por búsqueda: escribir, cuatro hallazgos y una pausa.
  ciclo(raiz, 12, 950, 4, (k) => {
    const [rubro, ciudad, filas] = busquedas[Math.floor(k / 6)], v = Math.min(4, k % 6);
    uno(raiz, "[data-rubro]").textContent = rubro;
    uno(raiz, "[data-ciudad]").textContent = ciudad;
    marcas.forEach((g, i) => g.classList.toggle("visto", i < v));
    lista.innerHTML = filas.map(([n, nota, p], i) => `<li class="${i < v ? "visto" : ""}"><b>${n}</b><span>★ ${nota}</span><em>${p}</em></li>`).join("");
  });
}

function susurro(raiz) {
  const charla = [
    ["Quiero cambiar de trabajo, pero no sé por dónde empezar.", "Preguntale qué probó hasta ahora y por qué no le funcionó.", 1],
    ["Hice dos cursos por mi cuenta y los dejé a la mitad.", "Ahí está el problema: le faltó seguimiento. Preguntá qué la hizo frenar.", 2],
    ["Me interesa, pero lo tengo que pensar.", "No insistas con el precio. Preguntá qué parte la hace dudar.", 3],
  ];
  const datos = ["Qué busca", "Qué probó antes", "Qué la frena"];
  // Dos pasos por frase: la dice y aparece la sugerencia.
  ciclo(raiz, charla.length * 2, 2300, 3, (k) => {
    const [frase, tip, n] = charla[Math.floor(k / 2)], hay = k % 2 === 1;
    uno(raiz, ".sus-dice q").textContent = frase;
    raiz.classList.toggle("habla", !hay);
    const p = uno(raiz, ".sus-tip");
    p.className = `sus-tip${hay ? " visto" : ""}`;
    p.textContent = hay ? tip : "Pensando una sugerencia…";
    uno(raiz, ".sus-panel ul").innerHTML = datos.map((d, i) => `<li class="${i < (hay ? n : n - 1) ? "hecho" : ""}">${d}</li>`).join("");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  [menu, fiestas,
    () => enviador(uno(document, ".env")),
    () => buscador(uno(document, ".bus")),
    () => susurro(uno(document, ".sus")),
  ].forEach((fn) => { try { fn(); } catch (e) { console.warn("[sistemas]", e?.message || e); } });
});
