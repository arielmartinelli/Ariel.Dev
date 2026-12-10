/** Minúsculas y sin tildes: «panaderia» encuentra «Panadería». */
const plano = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** ¿Están todas las palabras buscadas en alguno de los textos? */
export function coincide(busqueda, ...textos) {
  const donde = plano(textos.join(" "));
  return plano(busqueda).split(/\s+/).every((palabra) => donde.includes(palabra));
}
