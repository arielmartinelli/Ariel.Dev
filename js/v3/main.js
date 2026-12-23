/**
 * main.js — punto de entrada de la home v3.
 *
 * Cada efecto vive en su propio archivo y arranca por separado: si uno falla
 * (un navegador sin WebGL, por ejemplo), el resto de la página sigue.
 * Los datos (proyectos y reseñas) salen de los mismos módulos que usa el
 * resto del sitio: projects.js y reviews.js.
 */
import { getProjects, alCambiarProyectos } from "../projects.js";
import { obtenerResenasPublicas } from "../reviews.js";
import { estrellas } from "../iconos.js";
import { escapeHtml } from "../security.js";
import { montarComparativa } from "../comparativa.js";
import { iniciarTinta } from "./tinta.js";
import { partirLetras, animarLetras } from "./tipografia.js";
import { iniciarArmado } from "./armado.js";
import { pintarTrabajos, iniciarGaleria } from "./trabajos.js";
import { menu, alVer, cinta, proceso } from "./efectos.js";

// En prueba: los trabajos en calecita 3D (PC), solo con ?calecita en la dirección.
const PRUEBA_CALECITA = new URLSearchParams(location.search).has("calecita");
const montarCalecita = (proyectos) => import("./calecita.js").then((m) => m.calecita(proyectos)).catch((e) => console.warn("[v3] calecita:", e?.message || e));

const seguro = (nombre, fn) => {
  try { return fn(); } catch (e) { console.warn(`[v3] ${nombre}:`, e?.message || e); }
};

function resenas(lista) {
  const resumen = document.getElementById("resenas-resumen");
  const filas = document.getElementById("resenas-filas");
  if (!filas || !lista.length) return;
  const prom = lista.reduce((a, r) => a + (Number(r.rating) || 5), 0) / lista.length;
  if (resumen) {
    resumen.innerHTML = `
      <span class="resenas-nota">${prom.toFixed(1).replace(".", ",")}</span>
      <span><span class="resenas-estrellas" aria-hidden="true">${estrellas(Math.round(prom))}</span><br>
      <span class="mono">${lista.length} reseñas de clientes</span></span>`;
    resumen.setAttribute("aria-label", `Promedio ${prom.toFixed(1)} de 5 en ${lista.length} reseñas`);
  }
  const tarjeta = (r) => {
    const nombre = escapeHtml(r.client_name || "Cliente");
    const inicial = escapeHtml((r.client_name || "?").trim().charAt(0).toUpperCase());
    const nota = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 5)));
    return `<figure class="resena">
      <span class="resena-estrellas" aria-label="${nota} de 5">${estrellas(nota)}</span>
      <blockquote>${escapeHtml((r.comment || "").trim())}</blockquote>
      <footer><span class="resena-avatar" aria-hidden="true">${inicial}</span>
        <span><strong>${nombre}</strong><small>${escapeHtml(r.project_name || "Cliente")}</small></span></footer>
    </figure>`;
  };
  // Dos filas que van en sentidos opuestos. Cada fila va dos veces seguida
  // para que el bucle no tenga salto; la copia se oculta al lector.
  const mitad = Math.ceil(lista.length / 2);
  const grupos = [lista.slice(0, mitad), lista.slice(mitad).length ? lista.slice(mitad) : lista.slice(0, mitad)];
  filas.innerHTML = grupos.map((g, i) => {
    const html = g.map(tarjeta).join("");
    return `<div class="resenas-pista${i ? " inversa" : ""}" style="--dur:${g.length * 9}s">
      ${html}<div style="display:contents" aria-hidden="true">${html}</div></div>`;
  }).join("") + `<div class="resenas-movil">${lista.map(tarjeta).join("")}</div>`;

  // Celular: se pasan de a una con el dedo; los puntitos marcan cuál se ve.
  const puntos = document.getElementById("resenas-puntos");
  const visibles = () => [...filas.querySelectorAll(".resenas-movil > .resena")];
  if (puntos) {
    puntos.innerHTML = visibles().map(() => "<i></i>").join("");
    const marcar = () => {
      const cartas = visibles();
      if (!cartas.length) return;
      const x = filas.scrollLeft, w = cartas[0].offsetWidth + 12;
      const i = Math.round(x / w);
      [...puntos.children].forEach((p, k) => p.classList.toggle("activo", k === i));
    };
    filas.addEventListener("scroll", () => requestAnimationFrame(marcar), { passive: true });
    marcar();
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  seguro("menu", menu);
  seguro("letras", () => {
    partirLetras();
    animarLetras(document.getElementById("titulo-hero"));
    // En «Hablemos.» el ancho máximo es menor: la palabra ya ocupa toda la
    // pantalla y estirada se salía por la derecha.
    animarLetras(document.getElementById("contacto-titulo"), { radio: 320, pesoBase: 800, anchoMax: 108 });
  });
  seguro("tinta", () => iniciarTinta(document.getElementById("tinta")));
  seguro("armado", iniciarArmado);
  seguro("alVer", alVer);
  seguro("proceso", proceso);
  seguro("comparativa", () => montarComparativa(document.getElementById("comparativa")));

  // Entrada del hero: cuando la tipografía ya cargó, para que no salte.
  const listo = () => document.body.classList.add("listo");
  (document.fonts?.ready || Promise.resolve()).then(listo);
  setTimeout(listo, 1500);

  try {
    const proyectos = await getProjects();
    if (Array.isArray(proyectos) && proyectos.length) {
      seguro("trabajos", () => pintarTrabajos(proyectos));
      if (PRUEBA_CALECITA) montarCalecita(proyectos); else seguro("galeria", iniciarGaleria);
      seguro("cinta", () => cinta(proyectos.map((p) => p.title).filter(Boolean)));
      alCambiarProyectos(proyectos, (nuevos) => {
        if (!nuevos.length) return;
        seguro("trabajos", () => pintarTrabajos(nuevos));
        if (PRUEBA_CALECITA) montarCalecita(nuevos);
        window.dispatchEvent(new Event("resize")); // la galería de PC vuelve a medir
      });
    }
  } catch (e) {
    console.warn("[v3] proyectos:", e?.message || e);
  }

  try {
    seguro("resenas", async () => resenas(await obtenerResenasPublicas()));
  } catch (e) {
    console.warn("[v3] reseñas:", e?.message || e);
  }
});
