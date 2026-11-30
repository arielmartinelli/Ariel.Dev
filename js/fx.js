/**
 * fx.js — capa de efectos del rediseño v2 (home).
 *
 * Todo lo de acá es decorativo: si este archivo falla o no carga, la página
 * sigue funcionando igual que antes. Por eso cada efecto va en su propio
 * try/catch y ninguno toca datos ni formularios.
 *
 * Reglas que respeta:
 *  - Sin librerías de afuera: la CSP de producción es `script-src 'self'`.
 *    El orbe 3D es canvas 2D con proyección en perspectiva hecha a mano
 *    (unas 80 líneas), no Three.js (600 KB).
 *  - prefers-reduced-motion: el orbe se dibuja una sola vez, quieto, y no
 *    hay parallax.
 *  - Sin cursor propio ni luz de página completa: escribían variables en
 *    <html> en cada movimiento del mouse y repintaban toda la página.
 *  - Nada corre fuera de pantalla: el orbe se pausa con IntersectionObserver
 *    y cuando la pestaña se oculta.
 *  - En el celular no hay cursor: el orbe responde al dedo y, en Android,
 *    a la inclinación del teléfono (iOS pide permiso para eso; no vale la
 *    pena un cartel para un adorno).
 */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const isPhone = () => window.matchMedia("(max-width: 768px)").matches;

function safe(name, fn) {
    try { fn(); } catch (e) { console.warn(`[fx] ${name}:`, e?.message || e); }
}

/* --------------------------------------------------------------------------
   1. Orbe 3D del hero
   Esfera de puntos (distribución de Fibonacci, que reparte parejo sin polos
   amontonados) + un anillo inclinado. Gira solo; el mouse/dedo/giroscopio
   le cambia el ángulo con inercia.
   -------------------------------------------------------------------------- */
function initOrb() {
    const canvas = document.getElementById("hero-orb");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const COUNT = isPhone() ? 300 : 760;
    const RING = isPhone() ? 70 : 140;
    const pts = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < COUNT; i++) {
        const y = 1 - (i / (COUNT - 1)) * 2;
        const r = Math.sqrt(1 - y * y);
        const th = golden * i;
        pts.push([Math.cos(th) * r, y, Math.sin(th) * r]);
    }
    const ring = [];
    for (let i = 0; i < RING; i++) {
        const a = (i / RING) * Math.PI * 2;
        ring.push([Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55]);
    }

    let w = 0, h = 0, dpr = 1;
    const resize = () => {
        dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        const rect = canvas.getBoundingClientRect();
        w = rect.width; h = rect.height;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    new ResizeObserver(resize).observe(canvas);

    // Colores: se leen del tema en cada frame barato (2 variables).
    const css = getComputedStyle(document.body);
    let colA = css.getPropertyValue("--primary").trim() || "#6366f1";
    let colB = css.getPropertyValue("--secondary").trim() || "#06b6d4";
    new MutationObserver(() => {
        const c = getComputedStyle(document.body);
        colA = c.getPropertyValue("--primary").trim() || colA;
        colB = c.getPropertyValue("--secondary").trim() || colB;
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

    let rotY = 0, rotX = -0.35;
    let targetX = 0, targetY = 0;   // influencia del puntero, -1..1
    let curX = 0, curY = 0;

    const onPointer = (cx, cy) => {
        targetX = (cx / window.innerWidth) * 2 - 1;
        targetY = (cy / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", (e) => onPointer(e.clientX, e.clientY), { passive: true });
    window.addEventListener("touchmove", (e) => {
        const t = e.touches[0]; if (t) onPointer(t.clientX, t.clientY);
    }, { passive: true });
    // Giroscopio: en Android llega sin permiso; en iOS el evento no se dispara
    // sin requestPermission() y simplemente no pasa nada.
    window.addEventListener("deviceorientation", (e) => {
        if (e.gamma == null) return;
        targetX = Math.max(-1, Math.min(1, e.gamma / 35));
        targetY = Math.max(-1, Math.min(1, (e.beta - 45) / 35));
    }, { passive: true });

    const project = (p, cosY, sinY, cosX, sinX, R, cx, cy) => {
        // rotación Y
        let x = p[0] * cosY - p[2] * sinY;
        let z = p[0] * sinY + p[2] * cosY;
        // rotación X
        let y = p[1] * cosX - z * sinX;
        z = p[1] * sinX + z * cosX;
        const persp = 3.2 / (3.2 + z);
        return [cx + x * R * persp, cy + y * R * persp, z, persp];
    };

    const draw = () => {
        ctx.clearRect(0, 0, w, h);
        curX += (targetX - curX) * 0.05;
        curY += (targetY - curY) * 0.05;
        const ay = rotY + curX * 0.9;
        const ax = rotX + curY * 0.5;
        const cosY = Math.cos(ay), sinY = Math.sin(ay);
        const cosX = Math.cos(ax), sinX = Math.sin(ax);
        // Escritorio: detrás del panel, a la derecha. Celular: asoma arriba a
        // la derecha, detrás del estado y el título, sin tapar la lectura.
        const phone = isPhone();
        const R = phone ? w * 0.4 : Math.min(w, h) * 0.3;
        const cx = phone ? w * 0.86 : w * 0.72;
        const cy = phone ? 190 : h * 0.5;

        // halo
        const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.6);
        g.addColorStop(0, hexA(colA, 0.18));
        g.addColorStop(1, hexA(colA, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // anillo (atrás y adelante con distinta opacidad)
        const ringTilt = 0.42;
        const cR = Math.cos(ringTilt), sR = Math.sin(ringTilt);
        for (const p of ring) {
            const q = [p[0], p[1] * cR - p[2] * sR, p[1] * sR + p[2] * cR];
            const [x, y, z, s] = project(q, cosY, sinY, cosX, sinX, R, cx, cy);
            ctx.fillStyle = hexA(colB, z > 0 ? 0.18 : 0.6);
            ctx.fillRect(x, y, 1.6 * s, 1.6 * s);
        }

        // esfera
        for (const p of pts) {
            const [x, y, z, s] = project(p, cosY, sinY, cosX, sinX, R, cx, cy);
            const front = z < 0;
            const t = (p[1] + 1) / 2;                  // degradé vertical A→B
            ctx.fillStyle = hexA(t > 0.5 ? colA : colB, front ? 0.9 : 0.22);
            const size = (front ? 2.1 : 1.3) * s;
            ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
    };

    if (reduceMotion) { draw(); return; }

    let running = false, raf = 0, visible = true;
    const loop = () => {
        rotY += 0.0035;
        draw();
        raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!running && visible && !document.hidden) { running = true; loop(); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    new IntersectionObserver(([en]) => {
        visible = en.isIntersecting;
        visible ? start() : stop();
    }).observe(canvas);
    document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
    start();
}

function hexA(color, a) {
    // Acepta #rgb / #rrggbb; si viene otra cosa, devuelve tal cual.
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color);
    if (!m) return color;
    let h = m[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/* --------------------------------------------------------------------------
   3. Borde de luz que sigue al puntero en las tarjetas (delegado: sirve
      también para las tarjetas que se pintan después desde Supabase).
   -------------------------------------------------------------------------- */
function initSpotlight() {
    if (!finePointer) return;
    const SEL = ".fx-spot, .service-card, .paso-card, .stat-item, .stage-card-inner, .contacto-form, .contacto-canal, .selector-box, .resena-card-inner";
    document.addEventListener("pointermove", (e) => {
        const el = e.target.closest?.(SEL);
        if (!el) return;
        const r = el.getBoundingClientRect();
        const x = `${e.clientX - r.left}px`, y = `${e.clientY - r.top}px`;
        el.style.setProperty("--sx", x);
        el.style.setProperty("--sy", y);
        // --mx/--my son las que ya usaba el brillo de styles.css (.service-card-3d::before)
        el.style.setProperty("--mx", x);
        el.style.setProperty("--my", y);
    }, { passive: true });
}

/* --------------------------------------------------------------------------
   4. Títulos que entran palabra por palabra
   -------------------------------------------------------------------------- */
function initSplitTitles() {
    const titles = document.querySelectorAll(".section-title, .hero-title");
    titles.forEach((t) => {
        if (t.dataset.fxSplit) return;
        t.dataset.fxSplit = "1";
        let i = 0;
        const walk = (node) => {
            [...node.childNodes].forEach((n) => {
                if (n.nodeType === Node.TEXT_NODE) {
                    const frag = document.createDocumentFragment();
                    n.nodeValue.split(/(\s+)/).forEach((part) => {
                        if (!part) return;
                        if (/^\s+$/.test(part)) { frag.append(part); return; }
                        const outer = document.createElement("span");
                        outer.className = "fx-w";
                        const inner = document.createElement("span");
                        inner.className = "fx-wi";
                        inner.style.setProperty("--i", i++);
                        inner.textContent = part;
                        outer.append(inner);
                        frag.append(outer);
                    });
                    n.replaceWith(frag);
                } else if (n.nodeType === Node.ELEMENT_NODE) {
                    // Los .gradient-text se animan enteros: partirlos rompe el
                    // degradé (cada palabra tendría el suyo).
                    if (n.classList.contains("gradient-text")) {
                        n.classList.add("fx-wi");
                        n.style.setProperty("--i", i++);
                        const outer = document.createElement("span");
                        outer.className = "fx-w";
                        n.replaceWith(outer);
                        outer.append(n);
                    } else walk(n);
                }
            });
        };
        walk(t);
        t.classList.add("fx-split");
    });

    if (reduceMotion) { titles.forEach((t) => t.classList.add("fx-in")); return; }
    const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
            if (en.isIntersecting) { en.target.classList.add("fx-in"); io.unobserve(en.target); }
        });
    }, { threshold: 0.2, rootMargin: "0px 0px -8% 0px" });
    titles.forEach((t) => io.observe(t));
}

/* --------------------------------------------------------------------------
   7. Línea de tiempo del proceso: se va llenando con el scroll.
   -------------------------------------------------------------------------- */
function initTimeline() {
    const list = document.querySelector(".pasos-grid");
    if (!list) return;
    const items = [...list.querySelectorAll(".paso-card")];
    let ticking = false;
    const update = () => {
        const r = list.getBoundingClientRect();
        const vh = window.innerHeight;
        const p = Math.max(0, Math.min(1, (vh * 0.7 - r.top) / r.height));
        list.style.setProperty("--fx-progress", p.toFixed(3));
        items.forEach((it) => {
            const ir = it.getBoundingClientRect();
            it.classList.toggle("is-lit", ir.top < vh * 0.7);
        });
        ticking = false;
    };
    window.addEventListener("scroll", () => {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
}

/* --------------------------------------------------------------------------
   8. Parallax suave del hero y tilt 3D del panel con el mouse.
   -------------------------------------------------------------------------- */
function initHeroDepth() {
    if (reduceMotion) return;
    const hero = document.getElementById("hero");
    const content = hero?.querySelector(".hero-content");
    const visual = hero?.querySelector(".visual-glow-card");
    if (!hero || !content) return;

    let ticking = false;
    window.addEventListener("scroll", () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            const y = window.scrollY;
            if (y < window.innerHeight * 1.2) {
                const k = Math.min(1, y / window.innerHeight);
                content.style.setProperty("--fx-par", `${y * 0.18}px`);
                content.style.setProperty("--fx-fade", (1 - k * 0.9).toFixed(3));
            }
            ticking = false;
        });
    }, { passive: true });

    if (!visual || !finePointer) return;
    hero.addEventListener("pointermove", (e) => {
        const r = hero.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        visual.style.setProperty("--fx-rx", `${(-y * 10).toFixed(2)}deg`);
        visual.style.setProperty("--fx-ry", `${(x * 14).toFixed(2)}deg`);
    });
    hero.addEventListener("pointerleave", () => {
        visual.style.setProperty("--fx-rx", "0deg");
        visual.style.setProperty("--fx-ry", "0deg");
    });
}

/* --------------------------------------------------------------------------
   9. Botones magnéticos con brillo (todos los .btn-primary en escritorio)
   -------------------------------------------------------------------------- */
function initButtonShine() {
    if (!finePointer) return;
    document.addEventListener("pointermove", (e) => {
        const b = e.target.closest?.(".btn");
        if (!b) return;
        const r = b.getBoundingClientRect();
        b.style.setProperty("--bx", `${((e.clientX - r.left) / r.width) * 100}%`);
        b.style.setProperty("--by", `${((e.clientY - r.top) / r.height) * 100}%`);
    }, { passive: true });
}

/* --------------------------------------------------------------------------
   10. Servicios en el celular: filas que se despliegan (acordeón).
       En PC no hace nada: las tarjetas se ven completas.
   -------------------------------------------------------------------------- */
function initServiceAccordion() {
    const cards = [...document.querySelectorAll(".services-grid .service-card")];
    cards.forEach((card, i) => {
        const h3 = card.querySelector("h3");
        if (!h3 || h3.dataset.fxAcc) return;
        h3.dataset.fxAcc = "1";
        card.querySelector(".service-card-3d-inner")?.setAttribute("data-num", String(i + 1).padStart(2, "0"));
        // El título es el botón: así el lector de pantalla anuncia
        // «expandido/contraído» y se puede usar con teclado.
        h3.setAttribute("role", "button");
        h3.setAttribute("tabindex", "0");
        h3.setAttribute("aria-expanded", "false");
        const toggle = () => {
            if (!isPhone()) return;
            const open = !card.classList.contains("is-open");
            cards.forEach((c) => {
                c.classList.remove("is-open");
                c.querySelector("h3")?.setAttribute("aria-expanded", "false");
            });
            if (open) {
                card.classList.add("is-open");
                h3.setAttribute("aria-expanded", "true");
            }
        };
        card.addEventListener("click", (e) => {
            if (e.target.closest("a")) return;          // «Ver ventajas» navega normal
            toggle();
        });
        h3.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
        });
    });
}

/* --------------------------------------------------------------------------
   11. Portfolio en el celular: cómo se muestran los proyectos.
       - "celu": cada proyecto adentro de un teléfono, con su versión mobile
                 (EL QUE ESTÁ EN USO).
       - "3d":   carrusel con las tarjetas vecinas giradas en 3D.

       PARA CAMBIAR DE MODO: cambiar MODO_PORTFOLIO acá abajo a "3d".
       El código y los estilos de los dos modos quedan, así volver es una
       línea. Para mirar el otro sin tocar nada: ?proyectos=3d en la URL
       (solo afecta esa visita, no se guarda).
   -------------------------------------------------------------------------- */
const MODO_PORTFOLIO = "celu";
const MODOS = ["3d", "celu"];
function leerModo() {
    const q = new URLSearchParams(location.search).get("proyectos");
    return MODOS.includes(q) ? q : MODO_PORTFOLIO;
}

function initPortfolioModes() {
    const cont = document.getElementById("projects-stack-container");
    if (!cont) return;
    const modo = leerModo();
    cont.dataset.modo = modo;
    // Restos del selector de prueba: que nadie quede atado al modo que eligió.
    try { localStorage.removeItem("fx-proyectos"); } catch {}

    // Carrusel 3D: cada tarjeta se gira según qué tan lejos está del centro.
    let raf = 0;
    const update = () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
            const cards = cont.querySelectorAll(".stage-card");
            if (!isPhone() || modo !== "3d") {
                cards.forEach((c) => { c.style.removeProperty("--ry"); c.style.removeProperty("--sc"); c.style.removeProperty("--dim"); });
                return;
            }
            const mid = cont.scrollLeft + cont.clientWidth / 2;
            cards.forEach((c) => {
                const center = c.offsetLeft + c.offsetWidth / 2;
                const d = Math.max(-1.4, Math.min(1.4, (center - mid) / c.offsetWidth));
                const a = Math.min(1, Math.abs(d));
                c.style.setProperty("--ry", `${(-d * 38).toFixed(2)}deg`);
                c.style.setProperty("--sc", (1 - a * 0.14).toFixed(3));
                c.style.setProperty("--dim", (1 - a * 0.45).toFixed(3));
            });
        });
    };
    cont.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    // Las tarjetas llegan después desde Supabase: se recalcula cuando aparecen.
    new MutationObserver(update).observe(cont, { childList: true });
    update();
}

/* --------------------------------------------------------------------------
   12. Alto real del encabezado fijo en --alto-header. Lo usa el título de
       «Mis trabajos» para clavarse debajo (cambia al scrollear porque el
       encabezado se compacta).
   -------------------------------------------------------------------------- */
function initAltoHeader() {
    const header = document.querySelector(".header");
    if (!header) return;
    const poner = () => document.documentElement.style.setProperty(
        "--alto-header", `${Math.round(header.getBoundingClientRect().height)}px`);
    new ResizeObserver(poner).observe(header);
    poner();

    /* --cola-portfolio: el margen de abajo que necesita el título de «Mis
       trabajos» para soltarse EN EL MISMO MOMENTO que el mazo de proyectos
       (ver .portfolio-header en v2.css).

       Un sticky se suelta cuando su caja con margen toca el final de su
       contenedor. El mazo empieza a moverse cuando el final de
       #projects-stack-container toca a la última tarjeta (en su lugar de
       frenado, más su margen). En ese instante el final de .container está
       «cola» px más abajo («Ver todos»). El título tiene que llegar justo
       ahí: margen = (abajo de la última tarjeta + su margen + cola)
       − (abajo del título frenado). */
    const titulo = document.querySelector(".portfolio-header");
    const mazo = document.getElementById("projects-stack-container");
    const caja = titulo?.parentElement;
    if (!titulo || !mazo || !caja) return;
    const raiz = document.documentElement;
    const medir = () => {
        const ultima = mazo.lastElementChild;
        if (isPhone() || !ultima) { raiz.style.removeProperty("--cola-portfolio"); return; }
        const pie = parseFloat(getComputedStyle(caja).paddingBottom) || 0;
        const cola = caja.getBoundingClientRect().bottom - pie - mazo.getBoundingClientRect().bottom;
        const cs = getComputedStyle(ultima);
        const abajoUltima = (parseFloat(cs.top) || 0) + ultima.offsetHeight + (parseFloat(cs.marginBottom) || 0);
        const abajoTitulo = (parseFloat(getComputedStyle(titulo).top) || 0) + titulo.offsetHeight;
        const valor = `${Math.max(0, Math.round(abajoUltima + cola - abajoTitulo))}px`;
        if (raiz.style.getPropertyValue("--cola-portfolio") !== valor) {
            raiz.style.setProperty("--cola-portfolio", valor);
        }
    };
    let pendiente = false;
    const pedir = () => {
        if (pendiente) return;
        pendiente = true;
        requestAnimationFrame(() => { pendiente = false; medir(); });
    };
    new ResizeObserver(pedir).observe(caja);
    // Las tarjetas llegan después desde Supabase y app.js les pone el `top`.
    // El rAF de pedir() mide después de que app.js terminó de ubicarlas.
    new MutationObserver(pedir).observe(mazo, { childList: true });
    window.addEventListener("resize", pedir, { passive: true });
    pedir();
}

export function initFx() {
    document.documentElement.classList.add("fx-v2");
    safe("orb", initOrb);
    safe("spotlight", initSpotlight);
    safe("split", initSplitTitles);
    safe("timeline", initTimeline);
    safe("heroDepth", initHeroDepth);
    safe("buttonShine", initButtonShine);
    safe("serviceAccordion", initServiceAccordion);
    safe("portfolioModes", initPortfolioModes);
    safe("altoHeader", initAltoHeader);
}
