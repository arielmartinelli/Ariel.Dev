/**
 * GET /api/marco-permite?u=<url del demo>
 *
 * Responde si ese sitio se deja mostrar adentro de un marco (<iframe>).
 *
 * POR QUE ESTO NO SE PUEDE HACER EN EL NAVEGADOR
 * ---------------------------------------------
 * Cuando una página se niega a ser mostrada en un marco, el navegador la
 * bloquea y NO avisa. Lo medí con los cuatro casos posibles y desde el
 * JavaScript de la página se ven idénticos:
 *
 *     sitio                     evento   location.href   contentDocument
 *     bloqueado (deny)          load     SecurityError   null
 *     bloqueado (sameorigin)    load     SecurityError   null
 *     permitido                 load     SecurityError   null
 *     que ni siquiera existe    load     SecurityError   null
 *
 * O sea: el evento `load` se dispara igual, y todo lo demás tira el mismo
 * error de seguridad porque es otro dominio. No hay forma de distinguir
 * "cargó bien" de "lo bloquearon" desde adentro. Por eso la pregunta se
 * hace acá, donde sí se pueden leer las cabeceras.
 *
 * QUE MIRA
 * --------
 *   X-Frame-Options: DENY | SAMEORIGIN   -> no se deja
 *   Content-Security-Policy: frame-ancestors ...  -> depende de la lista
 *
 * Ante la duda (el sitio no responde, tarda, da error) contesta que NO se
 * deja: es mejor mostrar la captura guardada que un rectángulo en blanco.
 *
 * LA RESPUESTA SE CACHEA UN DIA
 * -----------------------------
 * Son cabeceras que casi nunca cambian. Sin cache, cada visitante que entra
 * al portfolio dispararía 19 pedidos desde el servidor. Con s-maxage, el
 * CDN de Vercel contesta por nosotros y la función corre una vez por día y
 * por sitio. `stale-while-revalidate` evita que el primero del día pague la
 * espera.
 */

const TIEMPO_LIMITE_MS = 6000;

/** De dónde aceptamos que nos pidan comprobar. */
function urlUsable(crudo) {
  let u;
  try {
    u = new URL(crudo);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;

  /* Nada de direcciones internas. Sin esto, cualquiera podría pedirle a
     nuestro servidor que golpee la red privada del hosting y contarnos qué
     encontró, usando esta función como puente (SSRF).
     OJO: en una URL, IPv6 viene ENTRE CORCHETES ("[::1]"); antes se comparaba
     sin sacarlos y "[::1]" pasaba el filtro (auditoría 2026-11, R3). */
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const privada =
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    /^(0|10|127)\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h) ||   // 100.64.0.0/10
    h.includes(":");   // cualquier IPv6 literal (::1, fc00::, fe80::, ::ffff:127.0.0.1…)
  if (privada) return null;

  return u;
}

/* --------------------------------------------------------------------------
   Lista blanca: solo se consultan los dominios de TUS proyectos.
   Antes la función aceptaba cualquier URL de internet; ahora el primer pedido
   tiene que ir a un dominio que esté en projects.demo_url. Se lee con la clave
   pública (projects es de lectura pública) y se guarda 10 minutos.
   -------------------------------------------------------------------------- */
let cacheHosts = { hosts: null, ts: 0 };

async function hostsPermitidos() {
  if (cacheHosts.hosts && Date.now() - cacheHosts.ts < 10 * 60 * 1000) return cacheHosts.hosts;
  const base = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const clave = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!base || !clave) return new Set();
  try {
    const r = await fetch(`${base}/rest/v1/projects?select=demo_url`, {
      headers: { apikey: clave, Authorization: `Bearer ${clave}` },
    });
    if (!r.ok) return cacheHosts.hosts || new Set();
    const filas = await r.json();
    const hosts = new Set();
    for (const f of filas) {
      try { hosts.add(new URL(f.demo_url).hostname.toLowerCase()); } catch { /* url rota: se ignora */ }
    }
    cacheHosts = { hosts, ts: Date.now() };
    return hosts;
  } catch {
    return cacheHosts.hosts || new Set();
  }
}

/* Redirecciones a mano: se valida CADA salto con urlUsable. Con
   `redirect: "follow"` un sitio permitido podía redirigir a una IP interna y
   el filtro no se enteraba. */
async function pedirSiguiendo(url, metodo, signal) {
  let actual = url;
  for (let salto = 0; salto < 5; salto++) {
    const r = await fetch(actual.href, {
      method: metodo,
      redirect: "manual",
      signal,
      headers: { "User-Agent": "ArielDev-PreviewCheck/1.0" },
    });
    if (r.status < 300 || r.status >= 400) return r;
    const destino = r.headers.get("location");
    const siguiente = destino ? urlUsable(new URL(destino, actual).href) : null;
    if (!siguiente) return null;
    actual = siguiente;
  }
  return null;
}

/** ¿La política de este sitio nos deja mostrarlo? */
function seDejaMostrar(cabeceras) {
  const xfo = String(cabeceras.get("x-frame-options") || "").toLowerCase();
  if (xfo.includes("deny") || xfo.includes("sameorigin")) return false;

  const csp = String(cabeceras.get("content-security-policy") || "").toLowerCase();
  const m = csp.match(/frame-ancestors([^;]*)/);
  if (m) {
    const lista = m[1].trim();
    // 'none' no deja a nadie; 'self' solo al propio sitio.
    if (!lista || lista.includes("'none'")) return false;
    const soloPropio = lista.split(/\s+/).filter(Boolean).every((x) => x === "'self'");
    if (soloPropio) return false;
  }
  return true;
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.statusCode = 405;
    return res.end();
  }

  const pedido = new URL(req.url, "http://localhost");
  const destino = urlUsable(pedido.searchParams.get("u") || "");

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");

  if (!destino) {
    res.statusCode = 200;
    return res.end(JSON.stringify({ vivo: false, motivo: "url-no-usable" }));
  }

  if (!(await hostsPermitidos()).has(destino.hostname.toLowerCase())) {
    res.statusCode = 200;
    return res.end(JSON.stringify({ vivo: false, motivo: "no-es-un-proyecto" }));
  }

  const corte = AbortController ? new AbortController() : null;
  const reloj = corte ? setTimeout(() => corte.abort(), TIEMPO_LIMITE_MS) : null;

  try {
    /* HEAD primero: alcanza para leer las cabeceras y no baja el cuerpo.
       Algunos servidores no lo soportan y contestan 405; ahí se reintenta
       con GET. Las redirecciones se siguen (varios demos redirigen a su
       dominio propio y la cabecera que vale es la del destino), pero de a
       una y validando cada salto: ver pedirSiguiendo. */
    let r = await pedirSiguiendo(destino, "HEAD", corte?.signal);
    if (r && (r.status === 405 || r.status === 501)) {
      r = await pedirSiguiendo(destino, "GET", corte?.signal);
    }

    if (!r) {
      res.statusCode = 200;
      return res.end(JSON.stringify({ vivo: false, motivo: "redireccion-no-permitida" }));
    }
    if (!r.ok) {
      res.statusCode = 200;
      return res.end(JSON.stringify({ vivo: false, motivo: `http-${r.status}` }));
    }

    const vivo = seDejaMostrar(r.headers);
    res.statusCode = 200;
    return res.end(JSON.stringify({ vivo, motivo: vivo ? "ok" : "cabecera-lo-prohibe" }));
  } catch (e) {
    res.statusCode = 200;
    return res.end(JSON.stringify({
      vivo: false,
      motivo: e?.name === "AbortError" ? "tardo-demasiado" : "no-respondio",
    }));
  } finally {
    if (reloj) clearTimeout(reloj);
  }
}
