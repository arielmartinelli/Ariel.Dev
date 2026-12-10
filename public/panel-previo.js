/* Tema y barra lateral del panel, antes de dibujar: sin esto, el modo claro
   arrancaba con un destello oscuro. Va aparte porque la política de seguridad
   no permite scripts escritos dentro del HTML. */
try {
  if (localStorage.getItem("panel-tema") === "claro") document.body.classList.replace("dark-theme", "light-theme");
  if (localStorage.getItem("panel-barra") === "chica") document.body.classList.add("barra-chica");
} catch { /* sin almacenamiento: queda lo de siempre */ }
