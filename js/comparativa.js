/**
 * comparativa.js — La tarjeta del hero: «Sin página web» vs «Con página web».
 *
 * Reemplaza al panel de estadísticas (js/panel-demo.js, que sigue en el repo
 * por si se quiere volver: es cambiar una línea en app.js). Ese panel mostraba
 * cómo se ve un sitio que YA existe; esta tarjeta le habla al que todavía no
 * tiene web y se pregunta si vale la pena: muestra el antes y el después.
 *
 * Cómo se mueve:
 *  - Alterna sola entre los dos estados cada ~4,5 s, con una barrita que
 *    marca cuánto falta para el cambio.
 *  - Si la persona toca un botón, se frena 9 s y después sigue sola.
 *  - Se pausa fuera de pantalla y con la pestaña oculta.
 *  - Con «reducir movimiento» no alterna sola y no anima: queda en «Con web».
 *
 * LOS NÚMEROS SON ILUSTRATIVOS Y LO DICE EN PANTALLA (siempre visible, no al
 * pasar el mouse), igual que hacía el panel anterior con «Vista
 * demostrativa». Todo sale de DATOS: para cambiar un texto se toca acá.
 */

const DATOS = {
  meses: ["Mes 1", "Mes 2", "Mes 3", "Mes 4", "Mes 5", "Mes 6"],
  consultas: {
    sin: [4, 5, 4, 5, 4, 5],
    con: [6, 10, 14, 19, 24, 30],
  },
  beneficios: [
    { rotulo: "Te encuentran en Google",     sin: ["No aparecés", 6],        con: ["Aparecés en búsquedas", 86] },
    { rotulo: "Abierto para consultas",      sin: ["Solo en tu horario", 32], con: ["Las 24 h, todos los días", 100] },
    { rotulo: "Confianza al primer vistazo", sin: ["Depende de tus redes", 38], con: ["Imagen profesional", 92] },
  ],
  costo: {
    sin: "$0 por mes… pero perdés a los que te buscan online",
    con: "Pago único, con flexibilidad en los pagos",
  },
  // Titular de cada estado: lo primero que se lee.
  veredicto: {
    sin: "Dependés del boca a boca",
    con: "Te encuentran y te escriben solos",
  },
  // Avisos que «caen» en el estado «con web», de a uno, en ronda.
  avisos: [
    { txt: "Nueva consulta por WhatsApp",       origen: "Desde tu web",     ico: "wa" },
    { txt: "Pedido de presupuesto",             origen: "Llegó desde Google", ico: "lupa" },
    { txt: "Consulta a las 23:40",              origen: "Mientras dormías", ico: "luna" },
    { txt: "Reserva confirmada",                origen: "Desde Instagram",  ico: "check" },
  ],
  sinAviso: { txt: "Sin consultas nuevas", origen: "Hoy tampoco" },
};

const ICONOS = {
  wa:    '<path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.5-4.3a8.5 8.5 0 1 1 15.5-4.6z"/>',
  lupa:  '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  luna:  '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  nada:  '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7"/>',
  sube:  '<path d="M4 16l5-5 4 4 7-7"/><path d="M14 8h6v6"/>',
  baja:  '<path d="M4 8l5 5 4-4 7 7"/><path d="M14 16h6v-6"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS[k]}</svg>`;

const ESTADOS = ["sin", "con"];
const INTERVALO = 4000;

export function montarComparativa(cont) {
  if (!cont) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const max = Math.max(...DATOS.consultas.con);

  cont.classList.add("cmp");
  cont.innerHTML = `
    <div class="cmp-top">
      <div class="cmp-switch" role="group" aria-label="Comparar">
        <span class="cmp-switch-pill" aria-hidden="true"></span>
        <button type="button" data-e="sin">Sin página web</button>
        <button type="button" data-e="con">Con página web</button>
      </div>
      <span class="cmp-etiqueta">Ejemplo ilustrativo</span>
    </div>

    <div class="cmp-veredicto">
      <span class="cmp-veredicto-ico"></span>
      <strong class="cmp-veredicto-txt"></strong>
    </div>

    <div class="cmp-grafico">
      <div class="cmp-grafico-cab">
        <span>Consultas por mes</span>
        <strong class="cmp-total"><span class="cmp-num">0</span><small>/mes</small></strong>
      </div>
      <div class="cmp-barras" aria-hidden="true">
        ${DATOS.meses.map((m, i) => `
          <div class="cmp-col">
            <span class="cmp-barra" style="--i:${i}"></span>
            <span class="cmp-mes">${m.replace("Mes ", "M")}</span>
          </div>`).join("")}
      </div>
    </div>

    <div class="cmp-avisos" aria-hidden="true"></div>

    <ul class="cmp-beneficios">
      ${DATOS.beneficios.map((b) => `
        <li class="cmp-ben">
          <div class="cmp-ben-cab">
            <span class="cmp-ben-rotulo">${b.rotulo}</span>
            <span class="cmp-ben-valor"></span>
          </div>
          <span class="cmp-medidor"><span class="cmp-medidor-relleno"></span></span>
        </li>`).join("")}
    </ul>

    <div class="cmp-costo">
      <span class="cmp-costo-rotulo">Costo</span>
      <span class="cmp-costo-txt"></span>
    </div>

    <span class="cmp-progreso" aria-hidden="true"><span></span></span>
    <p class="sr-only" aria-live="polite"></p>`;

  const $ = (s) => cont.querySelector(s);
  const botones = [...cont.querySelectorAll(".cmp-switch button")];
  const barras = [...cont.querySelectorAll(".cmp-barra")];
  const bens = [...cont.querySelectorAll(".cmp-ben")];
  const num = $(".cmp-num");
  const vivo = $("p[aria-live]");
  const progreso = $(".cmp-progreso span");

  let estado = null;
  let numActual = 0;

  const contarHasta = (dest) => {
    if (reduce) { num.textContent = dest; numActual = dest; return; }
    const desde = numActual, t0 = performance.now(), dur = 700;
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      num.textContent = Math.round(desde + (dest - desde) * e);
      if (k < 1) requestAnimationFrame(paso); else numActual = dest;
    };
    requestAnimationFrame(paso);
  };

  // ---- Avisos de consultas ---------------------------------------------
  // «Con web»: caen de a uno, en ronda (el nuevo entra arriba, el viejo se va).
  // «Sin web»: uno solo, gris y quieto.
  const avisos = $(".cmp-avisos");
  let rondaAvisos = 0, idxAviso = 0;
  const tarjetaAviso = (a, apagado) => `
    <div class="cmp-aviso${apagado ? " cmp-aviso-apagado" : ""}">
      <span class="cmp-aviso-ico">${svg(apagado ? "nada" : a.ico)}</span>
      <span class="cmp-aviso-txt"><strong>${a.txt}</strong><small>${a.origen}</small></span>
      <span class="cmp-aviso-hora">${apagado ? "" : "ahora"}</span>
    </div>`;
  const soltarAviso = () => {
    const a = DATOS.avisos[idxAviso++ % DATOS.avisos.length];
    avisos.insertAdjacentHTML("afterbegin", tarjetaAviso(a, false));
    const sobran = [...avisos.children].slice(2);
    sobran.forEach((n) => n.remove());
  };
  function reiniciarAvisos() {
    clearInterval(rondaAvisos);
    avisos.innerHTML = "";
    if (estado === "sin") {
      avisos.innerHTML = tarjetaAviso(DATOS.sinAviso, true);
      return;
    }
    soltarAviso();
    soltarAviso();                // arranca con los dos lugares llenos
    if (!reduce) rondaAvisos = setInterval(() => { if (visible && !document.hidden) soltarAviso(); }, 1600);
  }

  const pintar = (e) => {
    if (e === estado) return;
    estado = e;
    cont.dataset.estado = e;
    botones.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.e === e)));
    DATOS.consultas[e].forEach((v, i) => barras[i].style.setProperty("--h", `${Math.max(6, (v / max) * 100)}%`));
    const ultimo = DATOS.consultas[e].at(-1);
    contarHasta(ultimo);
    DATOS.beneficios.forEach((b, i) => {
      const [texto, pct] = b[e];
      bens[i].querySelector(".cmp-ben-valor").textContent = texto;
      bens[i].querySelector(".cmp-medidor-relleno").style.setProperty("--w", `${pct}%`);
    });
    $(".cmp-costo-txt").textContent = DATOS.costo[e];
    $(".cmp-veredicto-ico").innerHTML = svg(e === "con" ? "sube" : "baja");
    $(".cmp-veredicto-txt").textContent = DATOS.veredicto[e];
    reiniciarAvisos();
    vivo.textContent = e === "con"
      ? `Con página web: unas ${ultimo} consultas por mes en el ejemplo.`
      : `Sin página web: unas ${ultimo} consultas por mes en el ejemplo.`;
  };

  // ---- Alternado automático --------------------------------------------
  let manual = false, visible = true, encima = false, timer = 0, t0 = 0, restante = INTERVALO;

  const animarProgreso = (ms) => {
    progreso.style.transition = "none";
    progreso.style.transform = `scaleX(${1 - ms / INTERVALO})`;
    void progreso.offsetWidth;
    progreso.style.transition = `transform ${ms}ms linear`;
    progreso.style.transform = "scaleX(1)";
  };
  const congelarProgreso = () => {
    const k = 1 - restante / INTERVALO;
    progreso.style.transition = "none";
    progreso.style.transform = `scaleX(${k})`;
  };
  const programar = () => {
    clearTimeout(timer);
    if (manual || reduce || !visible || encima || document.hidden) return;
    t0 = performance.now();
    animarProgreso(restante);
    timer = setTimeout(() => {
      restante = INTERVALO;
      pintar(estado === "sin" ? "con" : "sin");
      programar();
    }, restante);
  };
  const pausar = () => {
    if (!timer) return;
    clearTimeout(timer); timer = 0;
    restante = Math.max(300, restante - (performance.now() - t0));
    congelarProgreso();
  };

  // Tocar un botón frena el cambio automático un rato (9 s) y después
  // sigue solo. Antes quedaba frenado para siempre, y con el mouse encima
  // también se pausaba: parecía que no cambiaba nunca.
  let retomar = 0;
  botones.forEach((b) => b.addEventListener("click", () => {
    manual = true;
    clearTimeout(timer); timer = 0;
    clearTimeout(retomar);
    cont.classList.add("cmp-manual");
    pintar(b.dataset.e);
    if (!reduce) retomar = setTimeout(() => {
      manual = false; restante = INTERVALO;
      cont.classList.remove("cmp-manual");
      programar();
    }, 9000);
  }));
  document.addEventListener("visibilitychange", () => (document.hidden ? pausar() : programar()));
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    visible ? programar() : pausar();
  }).observe(cont);

  // Arranca en «Sin web» para que el primer cambio muestre la mejora.
  pintar(reduce ? "con" : "sin");
  if (reduce) cont.classList.add("cmp-manual");
  programar();
}
