/**
 * efectos.js — los efectos chicos de la página.
 *
 *   menu()        menú del celular (pantalla completa)
 *   alVer()       las secciones aparecen al entrar en pantalla
 *   descifrar()   títulos que se "decodifican" al pasar el mouse
 *   cinta()       nombres de clientes; la velocidad sigue al scroll y
 *                 cambia de sentido si subís
 *   proceso()     los números del proceso se pintan antes de llegar
 */
import { escapeHtml } from "../security.js";

const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function menu() {
  const abrir = document.getElementById("abrir-menu");
  const cerrar = document.getElementById("cerrar-menu");
  const panel = document.getElementById("menu-movil");
  if (!abrir || !panel) return;
  const poner = (abierto) => {
    panel.classList.toggle("abierto", abierto);
    panel.setAttribute("aria-hidden", String(!abierto));
    abrir.setAttribute("aria-expanded", String(abierto));
    document.body.style.overflow = abierto ? "hidden" : "";
  };
  abrir.addEventListener("click", () => poner(true));
  cerrar?.addEventListener("click", () => poner(false));
  panel.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => poner(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") poner(false); });
}

export function alVer() {
  const els = document.querySelectorAll(".al-ver, .al-ver-servicio");
  if (quieto()) { els.forEach((e) => e.classList.add("visto")); return; }
  const io = new IntersectionObserver((entradas) => {
    entradas.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("visto"); io.unobserve(en.target); }
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });
  els.forEach((e) => io.observe(e));
}

/* Decodificar: las letras pasan por símbolos al azar y se van fijando de
   izquierda a derecha hasta formar la palabra. Dura ~450 ms. */
const SIGNOS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+=<>/\\0123456789";
export function descifrar(raiz = document) {
  if (quieto()) return;
  raiz.querySelectorAll("[data-scramble]").forEach((el) => {
    const original = el.textContent;
    let corriendo = 0;
    const disparar = () => {
      cancelAnimationFrame(corriendo);
      const t0 = performance.now();
      const paso = (t) => {
        const k = Math.min(1, (t - t0) / 450);
        const fijas = Math.floor(k * original.length);
        el.textContent = original.split("").map((c, i) =>
          i < fijas || c === " " ? c : SIGNOS[(Math.random() * SIGNOS.length) | 0]).join("");
        if (k < 1) corriendo = requestAnimationFrame(paso);
        else el.textContent = original;
      };
      corriendo = requestAnimationFrame(paso);
    };
    const destino = el.closest("a") || el;
    destino.addEventListener("pointerenter", disparar);
    destino.addEventListener("focus", disparar);
  });
}

/* Cinta de clientes. Se mueve sola y el scroll la empuja: bajar acelera,
   subir la da vuelta. */
export function cinta(nombres) {
  const pista = document.getElementById("cinta-pista");
  if (!pista || !nombres.length) return;
  const items = nombres.map((n) => `<span class="cinta-item">${escapeHtml(n)}</span>`).join("");
  pista.innerHTML = items + items; // dos vueltas: al llegar a la mitad se reinicia sin salto
  if (quieto()) return;

  let x = 0, vel = 0, sentido = -1, ultimoY = window.scrollY;
  const cuadro = () => {
    const dy = window.scrollY - ultimoY;
    ultimoY = window.scrollY;
    if (dy !== 0) sentido = dy > 0 ? -1 : 1;
    vel += (Math.abs(dy) * 0.25 - vel) * 0.08;
    x += sentido * (0.6 + vel);
    const mitad = pista.scrollWidth / 2;
    if (x <= -mitad) x += mitad;
    if (x > 0) x -= mitad;
    pista.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
}

/* Proceso: los números 01 a 04 se pintan de a uno a medida que bajás.
   Un paso se pinta cuando su número pasa por el 70 % de la pantalla. En el
   celular, además, una línea vertical se va llenando hasta el último paso
   pintado. Al subir se despintan. */
export function proceso() {
  const pista = document.getElementById("proceso-pista");
  if (!pista) return;
  const pasos = [...pista.querySelectorAll(".paso")];
  if (quieto()) { pasos.forEach((el) => el.classList.add("hecho")); pista.style.setProperty("--avance", "1"); return; }
  let pedido = false;
  const medir = () => {
    pedido = false;
    const corte = window.innerHeight * 0.7;
    pasos.forEach((el) => {
      const num = el.querySelector(".paso-num") || el;
      el.classList.toggle("hecho", num.getBoundingClientRect().top < corte);
    });
    // Línea: del primer número al último, según dónde está el corte.
    const r = pista.getBoundingClientRect();
    const avance = Math.max(0, Math.min(1, (corte - r.top) / Math.max(1, r.height - 40)));
    pista.style.setProperty("--avance", avance.toFixed(3));
  };
  const pedir = () => { if (!pedido) { pedido = true; requestAnimationFrame(medir); } };
  window.addEventListener("scroll", pedir, { passive: true });
  window.addEventListener("resize", pedir, { passive: true });
  medir();
}

/** Servicios (con mouse): copia de cada fila en negativo, que se destapa con
    un círculo desde el punto por donde entró el mouse (ver .servicio-tinta).
    La copia se crea recién la primera vez que entra el mouse: así Google no
    lee los textos dos veces. */
export function servicios() {
  if (!window.matchMedia("(hover: hover)").matches) return;
  document.querySelectorAll(".servicio").forEach((fila) => {
    let tinta;
    fila.addEventListener("pointerenter", (e) => {
      if (!tinta) {
        tinta = document.createElement("span");
        tinta.className = "servicio-tinta";
        tinta.setAttribute("aria-hidden", "true");
        tinta.innerHTML = fila.innerHTML;
        fila.append(tinta);
      }
      const r = tinta.getBoundingClientRect();
      tinta.style.setProperty("--mx", `${e.clientX - r.left}px`);
      tinta.style.setProperty("--my", `${e.clientY - r.top}px`);
      // Recién creada, primero tiene que existir cerrada para poder abrirse.
      getComputedStyle(tinta).clipPath;
      fila.classList.add("abierta");
    });
    fila.addEventListener("pointerleave", () => fila.classList.remove("abierta"));
  });
}
