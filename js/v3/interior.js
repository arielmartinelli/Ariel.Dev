/**
 * interior.js — las páginas de adentro: /proyectos y las de cada servicio.
 *
 * Busca en la página un contenedor con [data-proyectos]:
 *   data-proyectos="todos"      → todos, con filtros por tipo (/proyectos)
 *   data-proyectos="landing"    → solo esa categoría (páginas de servicio)
 *   data-limite="4"             → cuántos mostrar como máximo
 *
 * En /proyectos, en la computadora, la lista es un índice con una pantalla
 * fija al costado (indice.js).
 *
 * Las tarjetas son las mismas de la home (trabajos.js): marco de navegador
 * con la captura de PC en la computadora y teléfono en el celular.
 */
import { getProjects, alCambiarProyectos } from "../projects.js";
import { tarjeta, inicialSiFalta, etiqueta } from "./trabajos.js";
import { menu, alVer } from "./efectos.js";
import { indice } from "./indice.js";
import { fiestas } from "./fiestas.js";

const seguro = (fn) => { try { fn(); } catch (e) { console.warn("[v3]", e?.message || e); } };

async function proyectos(cont) {
  const filtro = cont.dataset.proyectos;
  const limite = Number(cont.dataset.limite) || Infinity;
  let lista = [];
  try { lista = await getProjects(); } catch (e) { console.warn("[v3] proyectos:", e?.message || e); }
  if (!Array.isArray(lista)) lista = [];
  const filtros = document.getElementById("filtros");
  const vitrina = document.getElementById("vitrina");
  const mostrarEnVitrina = vitrina ? indice(cont, vitrina) : null;

  const pintar = (cat) => {
    const elegidos = lista.filter((p) => cat === "todos" || p.category === cat).slice(0, limite);
    cont.innerHTML = elegidos.length
      ? elegidos.map(tarjeta).join("")
      : `<p class="archivo-vacio">Todavía no hay trabajos de este tipo para mostrar.</p>`;
    cont.setAttribute("aria-busy", "false");
    inicialSiFalta(cont);
    mostrarEnVitrina?.(elegidos);
  };

  if (filtro !== "todos") {
    const mostrar = () => {
      pintar(filtro);
      cont.closest("section")?.toggleAttribute("hidden", !cont.querySelector(".obra"));
    };
    mostrar();
    alCambiarProyectos(lista, (nuevos) => { lista = nuevos; mostrar(); });
    return;
  }

  // /proyectos: botones para filtrar por tipo, con la cantidad de cada uno.
  const desdeUrl = new URLSearchParams(location.search).get("tipo");
  const categorias = () => [...new Set(lista.map((p) => p.category).filter(Boolean))];
  let actual = categorias().includes(desdeUrl) ? desdeUrl : "todos";
  const pintarFiltros = () => {
    if (!filtros) return;
    const boton = (c, n, txt) => `<button type="button" data-cat="${c}" aria-pressed="${c === actual}">${txt}<span>${n}</span></button>`;
    filtros.innerHTML = boton("todos", lista.length, "Todos") +
      categorias().map((c) => boton(c, lista.filter((p) => p.category === c).length, etiqueta(c))).join("");
  };
  if (filtros) {
    pintarFiltros();
    filtros.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-cat]");
      if (!b) return;
      actual = b.dataset.cat;
      filtros.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      const url = new URL(location.href);
      if (actual === "todos") url.searchParams.delete("tipo"); else url.searchParams.set("tipo", actual);
      history.replaceState(null, "", url);
      pintar(actual);
    });
  }
  pintar(actual);
  alCambiarProyectos(lista, (nuevos) => {
    lista = nuevos;
    if (!categorias().includes(actual)) actual = "todos";
    pintarFiltros();
    pintar(actual);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  seguro(menu);
  seguro(fiestas);
  seguro(alVer);
  document.querySelectorAll("[data-proyectos]").forEach((c) => proyectos(c));
});
