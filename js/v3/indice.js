/**
 * indice.js — /proyectos en la computadora.
 *
 * A la izquierda, los nombres en grande. A la derecha, una pantalla fija que
 * muestra el proyecto activo en computadora y en celular. El activo es el que
 * pasa por el medio al bajar, o el que se señala con el mouse o el teclado.
 *
 * Las filas son las mismas tarjetas de siempre (trabajos.js): el CSS las
 * convierte en renglones. En el celular esto no hace nada.
 */
import { escapeHtml, safeUrl } from "../security.js";
import { dominioDe, inicialSiFalta } from "./trabajos.js";

const enPC = window.matchMedia("(min-width: 861px)");

export function indice(listado, vitrina) {
  let lista = [], actual = -1, raf = 0;
  const filas = () => [...listado.querySelectorAll(".obra")];

  vitrina.innerHTML = `
    <a class="vitrina-link" target="_blank" rel="noopener noreferrer" tabindex="-1">
      <div class="obra-marco">
        <div class="obra-barra"><i></i><i></i><i></i><span></span></div>
        <div class="obra-pc vitrina-pila"></div>
      </div>
      <div class="vitrina-tel"><div class="vitrina-pila"></div></div>
    </a>
    <p class="vitrina-desc"></p>`;
  const link = vitrina.querySelector("a");
  const [pc, movil] = vitrina.querySelectorAll(".vitrina-pila");

  const imagen = (p, tipo) => {
    const id = encodeURIComponent(String(p.id));
    const conLink = safeUrl(p.demoUrl) !== "#";
    return `<img src="/images/${tipo}/${id}.webp" alt="" decoding="async"
      data-inicial="${escapeHtml((p.title || "?").trim().charAt(0).toUpperCase())}"
      data-respaldo="${conLink ? `/api/captura?id=${id}&amp;t=${tipo}` : ""}">`;
  };

  // La pantalla nueva entra por encima de la anterior, en el sentido del scroll.
  const apilar = (pila, p, tipo, sube) => {
    const capa = document.createElement("div");
    capa.className = `vitrina-capa ${sube ? "desde-arriba" : "desde-abajo"}`;
    capa.innerHTML = imagen(p, tipo);
    inicialSiFalta(capa);
    pila.appendChild(capa);
    while (pila.children.length > 3) pila.firstElementChild.remove();
    capa.addEventListener("animationend", () => {
      while (capa.previousElementSibling) capa.previousElementSibling.remove();
    }, { once: true });
  };

  const activar = (i) => {
    const p = lista[i];
    if (!p || i === actual) return;
    const sube = i < actual;
    actual = i;
    filas().forEach((f, n) => f.classList.toggle("activa", n === i));
    const url = safeUrl(p.demoUrl);
    if (url && url !== "#") link.href = url; else link.removeAttribute("href");
    vitrina.querySelector(".obra-barra span").textContent = dominioDe(url);
    vitrina.querySelector(".vitrina-desc").textContent = p.description || "";
    apilar(pc, p, "pc", sube);
    apilar(movil, p, "movil", sube);
    // Las vecinas se van bajando, así el próximo cambio no espera la foto.
    [i - 1, i + 1, i + 2].forEach((n) => {
      if (lista[n]) ["pc", "movil"].forEach((t) => { new Image().src = `/images/${t}/${encodeURIComponent(String(lista[n].id))}.webp`; });
    });
  };

  const elegir = () => {
    raf = 0;
    if (!enPC.matches || !lista.length) return;
    const todas = filas();
    const senalada = todas.findIndex((f) => f.matches(":hover"));
    if (senalada >= 0) { activar(senalada); return; }
    const medio = window.innerHeight * 0.45;
    let mejor = 0, menor = Infinity;
    todas.forEach((f, i) => {
      const r = f.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - medio);
      if (d < menor) { menor = d; mejor = i; }
    });
    activar(mejor);
  };
  const pedir = () => { if (!raf) raf = requestAnimationFrame(elegir); };

  window.addEventListener("scroll", pedir, { passive: true });
  window.addEventListener("resize", pedir, { passive: true });
  ["pointerover", "focusin"].forEach((ev) => listado.addEventListener(ev, (e) => {
    const fila = e.target.closest(".obra");
    if (fila && enPC.matches) activar(filas().indexOf(fila));
  }));

  /** Se llama cada vez que cambia lo que muestra la lista. */
  return (nueva) => {
    lista = nueva;
    actual = -1;
    vitrina.hidden = !lista.length;
    pedir();
  };
}
