/**
 * tinta.js — el fondo del hero: curvas de nivel que se deforman con el puntero.
 *
 * WebGL escrito a mano (sin Three.js: la CSP solo deja correr scripts propios
 * y para un plano con un shader no hace falta una librería de 600 KB).
 *
 * Cómo funciona el shader:
 *   1. Un ruido fractal (fbm) deformado por otro ruido da un "terreno" suave.
 *   2. De ese terreno se dibujan solo las CURVAS DE NIVEL (fract(v * N)),
 *      como un mapa topográfico: líneas finas de tinta sobre el papel.
 *   3. El puntero empuja el terreno (remolino) y tiñe de violeta las líneas
 *      que tiene cerca.
 *   4. Una máscara lo concentra a la derecha y abajo, para no ensuciar el
 *      titular.
 *
 * Cuidados:
 *   - Se dibuja a menos resolución que la pantalla (es un fondo difuso).
 *   - Se pausa fuera de pantalla y con la pestaña oculta.
 *   - Con «reducir movimiento» se dibuja un solo cuadro, quieto.
 *   - En el celular, sin puntero, responde al dedo y a la inclinación.
 */

const VERT = `
attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
uniform vec2 r;      // resolución
uniform float t;     // tiempo
uniform vec2 m;      // puntero, 0..1
uniform float mi;    // intensidad del puntero (sube al moverse, baja quieto)

float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x),
             mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * n(p); p *= 2.03; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / r;
  vec2 asp = vec2(r.x / r.y, 1.0);
  vec2 p = uv * asp * 2.0;
  vec2 mp = m * asp * 2.0;
  vec2 dv = p - mp;
  float d = length(dv);

  vec2 q = vec2(fbm(p + t * 0.04), fbm(p + vec2(5.2, 1.3) - t * 0.035));
  // remolino alrededor del puntero
  float giro = mi * 0.9 / (d * d * 5.0 + 0.6);
  q += vec2(-dv.y, dv.x) * giro * 0.35;
  float v = fbm(p * 0.9 + 2.6 * q);

  // ancho de línea en píxeles reales (fwidth no está en WebGL1 sin extensión):
  // se aproxima con la escala de la pantalla para que el trazo quede fino.
  float banda = abs(fract(v * 9.0) - 0.5);
  float linea = smoothstep(0.035, 0.012, banda);

  float mascara = smoothstep(0.45, 1.05, uv.x * 0.9 + (1.0 - uv.y) * 0.25);
  float cerca = exp(-d * 1.8) * mi;

  vec3 tinta = vec3(0.055, 0.055, 0.047);
  vec3 senal = vec3(0.388, 0.4, 0.945); // violeta de la marca, #6366f1
  vec3 col = mix(tinta, senal, clamp(cerca * 1.6, 0.0, 1.0));
  float a = linea * (0.30 * mascara + cerca * 0.7);
  gl_FragColor = vec4(col * a, a);
}`;

export function iniciarTinta(canvas) {
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) return; // sin WebGL el hero queda en papel liso: no pasa nada

  const compilar = (tipo, src) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compilar(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compilar(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = {
    r: gl.getUniformLocation(prog, "r"),
    t: gl.getUniformLocation(prog, "t"),
    m: gl.getUniformLocation(prog, "m"),
    mi: gl.getUniformLocation(prog, "mi"),
  };

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // A ~85% de la resolución: menos sería más rápido pero las líneas finas se
  // empastan y parecen manchas.
  const escala = Math.min(window.devicePixelRatio || 1, 1.5) * 0.85;
  const medir = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(w * escala));
    canvas.height = Math.max(1, Math.round(h * escala));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  medir();
  new ResizeObserver(medir).observe(canvas);

  // Puntero con inercia; la intensidad sube al moverse y decae sola.
  let mx = 0.72, my = 0.4, tx = mx, ty = my, mi = 0, objetivoMi = 0;
  const mover = (x, y) => {
    const rc = canvas.getBoundingClientRect();
    tx = (x - rc.left) / rc.width;
    ty = 1 - (y - rc.top) / rc.height;
    objetivoMi = 1;
  };
  window.addEventListener("pointermove", (e) => mover(e.clientX, e.clientY), { passive: true });
  window.addEventListener("touchmove", (e) => { const t = e.touches[0]; if (t) mover(t.clientX, t.clientY); }, { passive: true });
  window.addEventListener("deviceorientation", (e) => {
    if (e.gamma == null) return;
    tx = 0.5 + Math.max(-1, Math.min(1, e.gamma / 40)) * 0.4;
    ty = 0.5 - Math.max(-1, Math.min(1, (e.beta - 45) / 40)) * 0.3;
    objetivoMi = 0.6;
  }, { passive: true });

  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const t0 = performance.now();
  const dibujar = (ahora) => {
    mx += (tx - mx) * 0.06;
    my += (ty - my) * 0.06;
    mi += (objetivoMi - mi) * 0.05;
    objetivoMi *= 0.985;
    gl.uniform2f(U.r, canvas.width, canvas.height);
    gl.uniform1f(U.t, (ahora - t0) / 1000);
    gl.uniform2f(U.m, mx, my);
    gl.uniform1f(U.mi, mi);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  if (quieto) { dibujar(t0 + 8000); return; }

  let visible = true, raf = 0;
  const bucle = (ahora) => { dibujar(ahora); raf = requestAnimationFrame(bucle); };
  const arrancar = () => { cancelAnimationFrame(raf); if (visible && !document.hidden) raf = requestAnimationFrame(bucle); };
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; arrancar(); }).observe(canvas);
  document.addEventListener("visibilitychange", arrancar);
  arrancar();
}
