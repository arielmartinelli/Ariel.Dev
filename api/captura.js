/**
 * GET /api/captura?id=<id del proyecto>&t=pc|movil
 *
 * La foto de un proyecto que todavía no tiene su archivo en
 * public/images/pc|movil (recién cargado desde el panel).
 *
 * Recibe el ID y no una URL: la dirección sale de la tabla projects, así que
 * nadie puede usar esto para sacarle fotos a cualquier sitio.
 *
 * La foto la saca Microlink (plan gratis, con tope de pedidos por día). Por
 * eso el CDN de Vercel la guarda un mes: se pide una vez y no por visitante.
 * Si falla responde error, sin cachear, y la tarjeta muestra la inicial.
 */
export const config = { maxDuration: 40 };

const VISTAS = {
  pc: { "viewport.width": "1440", "viewport.height": "900", "viewport.deviceScaleFactor": "1" },
  movil: { "viewport.width": "390", "viewport.height": "844", "viewport.deviceScaleFactor": "2", "viewport.isMobile": "true" },
};

function fallar(res, codigo) {
  res.statusCode = codigo;
  res.setHeader("Cache-Control", "no-store");
  res.end();
}

async function demoDe(id) {
  const base = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const clave = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!base || !clave) return null;
  const r = await fetch(`${base}/rest/v1/projects?select=demo_url&id=eq.${id}`, {
    headers: { apikey: clave, Authorization: `Bearer ${clave}` },
  });
  if (!r.ok) return null;
  const url = (await r.json())[0]?.demo_url;
  return /^https?:\/\//i.test(url || "") ? url : null;
}

export default async function handler(req, res) {
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return fallar(res, 405); }
  const q = new URL(req.url, "http://localhost").searchParams;
  const id = q.get("id") || "";
  const tipo = q.get("t") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !Object.hasOwn(VISTAS, tipo)) return fallar(res, 400);

  try {
    const url = await demoDe(id);
    if (!url) return fallar(res, 404);
    const pedido = new URLSearchParams({
      url, meta: "false", screenshot: "true", "screenshot.type": "jpeg",
      embed: "screenshot.url", waitForTimeout: "3000", ...VISTAS[tipo],
    });
    const r = await fetch(`https://api.microlink.io/?${pedido}`, { signal: AbortSignal.timeout(35000) });
    const mime = r.headers.get("content-type") || "";
    if (!r.ok || !mime.startsWith("image/")) {
      console.error("captura:", r.status, mime);
      return fallar(res, 502);
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", mime);
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000");
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    console.error("captura:", e?.message || e);
    fallar(res, 502);
  }
}
