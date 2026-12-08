/**
 * tipografia.js — letras que cambian de ancho y peso según el puntero.
 *
 * Archivo es una tipografía variable con dos ejes: ancho (62 a 125) y peso
 * (100 a 900). Cada letra de un [data-vt] se envuelve en un <span class="vt">
 * y recibe sus propios valores en --w y --p según qué tan cerca está el
 * puntero: las cercanas se ensanchan y engordan, las lejanas vuelven a lo
 * normal. Las palabras van en bloques sin corte, así en el celular el
 * titular sigue partiendo por palabras y no por letras.
 *
 * Sin mouse (celular) quedan quietas: al ensancharse empujaban el renglón.
 * Con mouse quieto fuera de la página, una ola lenta las recorre.
 * Con «reducir movimiento», nada se mueve.
 */

export function partirLetras(raiz = document) {
  raiz.querySelectorAll("[data-vt]").forEach((el) => {
    if (el.dataset.vtListo) return;
    el.dataset.vtListo = "1";
    const texto = el.textContent;
    el.setAttribute("aria-label", texto);
    el.textContent = "";
    // Se corta solo en espacios comunes: el espacio duro (&nbsp;) queda
    // dentro de la palabra, así «7 días» no se separa.
    texto.split(/([ \t\n]+)/).forEach((parte) => {
      if (!parte) return;
      if (/^[ \t\n]+$/.test(parte)) { el.append(" "); return; }
      const palabra = document.createElement("span");
      palabra.style.display = "inline-block";
      palabra.style.whiteSpace = "nowrap";
      palabra.setAttribute("aria-hidden", "true");
      for (const c of parte) {
        const s = document.createElement("span");
        s.className = "vt";
        s.textContent = c;
        palabra.append(s);
      }
      el.append(palabra);
    });
  });
}

export function animarLetras(contenedor, { radio = 220, anchoMax = 125, pesoBase = 760, pesoMax = 900 } = {}) {
  if (!contenedor) return;
  const letras = [...contenedor.querySelectorAll(".vt")];
  if (!letras.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Solo con mouse. En el celular las letras quedan quietas: al cambiar de
  // ancho movían el resto del renglón y el titular daba saltos.
  const finoPuntero = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!finoPuntero) return;
  let px = -9999, py = -9999, activo = false, visible = true, raf = 0;
  const actual = letras.map(() => ({ w: 100, p: pesoBase }));

  if (finoPuntero) {
    window.addEventListener("pointermove", (e) => { px = e.clientX; py = e.clientY; activo = true; }, { passive: true });
    document.addEventListener("pointerleave", () => { activo = false; });
  }

  const cuadro = (ahora) => {
    for (let i = 0; i < letras.length; i++) {
      let fuerza;
      if (activo) {
        const r = letras[i].getBoundingClientRect();
        const dx = r.left + r.width / 2 - px, dy = r.top + r.height / 2 - py;
        fuerza = Math.exp(-(dx * dx + dy * dy) / (radio * radio));
      } else {
        // ola lenta que recorre el titular
        fuerza = 0.5 + 0.5 * Math.sin(ahora / 900 - i * 0.35);
        fuerza *= 0.45;
      }
      const w = 100 + (anchoMax - 100) * fuerza;
      const p = pesoBase + (pesoMax - pesoBase) * fuerza;
      const a = actual[i];
      a.w += (w - a.w) * 0.18;
      a.p += (p - a.p) * 0.18;
      letras[i].style.setProperty("--w", a.w.toFixed(1));
      letras[i].style.setProperty("--p", a.p.toFixed(0));
    }
    raf = requestAnimationFrame(cuadro);
  };

  const arrancar = () => { cancelAnimationFrame(raf); if (visible && !document.hidden) raf = requestAnimationFrame(cuadro); };
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; arrancar(); }).observe(contenedor);
  document.addEventListener("visibilitychange", arrancar);
  arrancar();
}
