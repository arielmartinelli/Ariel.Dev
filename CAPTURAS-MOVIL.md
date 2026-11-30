# Capturas en vista de teléfono (public/images/movil)

Una por proyecto, con el **id del proyecto** como nombre: `<id>.webp`.
Las usa el portfolio en el celular (modo «En el celular», ver `js/vista-viva.js`).

- Tamaño: 390×844 de pantalla a 2x (780×1688 px), emulando un iPhone real
  (ancho de 390px, toque, user agent móvil) con Playwright.
- Si un proyecto no tiene archivo acá, la tarjeta usa el sitio en vivo o la
  portada de siempre: no se rompe nada.

## Cuando agregás un proyecto nuevo
Sacá la captura del sitio en vista de teléfono a 390×844 (en Chrome:
F12 → ícono de celular → "iPhone 12 Pro" → captura de pantalla), guardala
como `.webp` con el id del proyecto (el que se ve en el panel) y ponela en
esta carpeta. O pedíselo a Claude: el script que las generó usa Playwright.
