/**
 * fiestas.js — decide si van las decoraciones de Navidad.
 *
 * Se muestran hasta el 5 de enero de 2027 inclusive (hora de Argentina) y
 * después se apagan solas. Pasada esa fecha no se descarga nada de
 * navidad.js ni de navidad.css.
 */
const HASTA = Date.parse("2027-01-06T00:00:00-03:00");

export function fiestas() {
  if (Date.now() >= HASTA) return;
  import("./navidad.js")
    .then((m) => m.decorar())
    .catch((e) => console.warn("[v3] navidad:", e?.message || e));
}
