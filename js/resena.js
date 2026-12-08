import { sanitizeText } from "./security.js";
import { avisar } from "./ui-dialogs.js";
import { ico } from "./iconos.js";
import { guardarResena } from "./reviews.js";

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("form-publico-resena");
  if (!form) return;

  // Estrellas: cinco botones que manejan el <select> oculto, que es lo que
  // se lee al enviar.
  const select = document.getElementById("resena-estrellas");
  const txt = document.getElementById("estrellas-txt");
  const estrellas = [...document.querySelectorAll(".resena-estrellas button")];
  const marcar = (v) => {
    select.value = String(v);
    estrellas.forEach((b) => {
      const on = Number(b.dataset.v) <= v;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(Number(b.dataset.v) === v));
    });
    if (txt) txt.textContent = select.options[select.selectedIndex]?.textContent || "";
  };
  estrellas.forEach((b) => b.addEventListener("click", () => marcar(Number(b.dataset.v))));
  marcar(Number(select.value) || 5);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const nombre = sanitizeText(document.getElementById("resena-nombre").value, 100);
    const estrellas = Number(document.getElementById("resena-estrellas").value) || 5;
    const empresa = sanitizeText(document.getElementById("resena-empresa").value, 100);
    const comentario = sanitizeText(document.getElementById("resena-comentario").value, 1000);

    if (!nombre || !comentario) {
      avisar("Campos requeridos", "Ingresá tu nombre y tu comentario.", "warning");
      return;
    }

    const btn = document.getElementById("btn-enviar-publico");
    btn.disabled = true;
    btn.textContent = "Guardando reseña…";

    try {
      const res = await guardarResena({
        client_name: nombre,
        project_name: empresa || "Proyecto Web",
        company_url: "", // El link del sitio web lo asigna Ariel desde el panel de administración
        rating: estrellas,
        comment: comentario,
      });

      // Antes esto no se miraba: guardarResena devolvía ok:true siempre, así
      // que el cliente veía la pantalla de éxito con el confeti aunque su
      // reseña no se hubiera guardado en ningún lado.
      if (!res?.ok) {
        avisar("No se pudo enviar", res?.error || "Probá de nuevo en un momento.", "error");
        return;
      }

      document.getElementById("card-form-resena").classList.add("hidden");
      document.getElementById("card-exito-resena").classList.remove("hidden");

      if (typeof window.confetti === "function") {
        window.confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      }
    } catch (err) {
      console.error("Error guardando reseña:", err);
      avisar("No se pudo enviar", "Ocurrió un error. Por favor probá nuevamente.", "error");
    } finally {
      btn.disabled = false;
      /* innerHTML: el ícono es un <svg>, no texto. El string es literal
         nuestro, no entra nada de afuera. */
      btn.innerHTML = `${ico("estrella", "pico pico-sm", { relleno: true })} Publicar mi reseña`;
    }
  });
});
