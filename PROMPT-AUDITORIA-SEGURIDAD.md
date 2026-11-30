Quiero una auditoría de seguridad de ESTE proyecto (es mío). Pensá como un atacante, pero probá todo con evidencia real del código y de la configuración: no quiero respuestas genéricas ni "depende".

## Cómo trabajar

1. **Primero entendé el proyecto.** Contame en 3–5 líneas:
   - el stack (framework, backend, base de datos, hosting, pagos, IA);
   - dónde vive cada secreto;
   - qué partes son públicas y cuáles requieren login.

   Leé el código, los archivos de configuración (`vercel.json`, `netlify.toml`, `_headers`, `.env.example`, `vite.config`, `next.config`, etc.), las migraciones o el SQL de la base, y las funciones serverless o la API.
2. **Revisá cada uno de los 16 puntos de abajo.** Para cada uno respondé:
   - **Estado:** ✅ Protegido · ⚠️ Débil · ❌ Vulnerable · ➖ No aplica (y por qué).
   - **Evidencia:** archivo y línea (`ruta:línea`), o el resultado de una prueba.
   - **Ataque concreto:** si está débil o vulnerable, qué haría exactamente un atacante, paso a paso.
   - **Arreglo:** el cambio puntual, con código o SQL.
3. **Pruebas reales, solo de lectura.** Si el proyecto usa Supabase, Firebase o una API, probá con la clave PÚBLICA, que es la que tiene cualquier visitante, qué tablas se pueden leer o escribir y si el registro de usuarios está abierto (por ejemplo, `GET /auth/v1/settings`).

   **No** crees cuentas, **no** escribas, **no** borres y **no** modifiques nada en producción sin pedirme permiso antes.
4. **Secretos:**
   - buscá claves en el bundle que se manda al navegador (corré el build y revisá `dist/`);
   - buscá en TODO el historial de Git (`git log --all -p`) si alguna vez se commiteó un `.env` o un token;
   - no me muestres los valores de los secretos: solo nombre, tipo y en qué commit está.
5. **Entregá:**
   - una tabla resumen ordenada por severidad (Crítica / Alta / Media / Baja / Info);
   - el detalle de los 16 puntos;
   - todo guardado en `AUDITORIA-SEGURIDAD-<fecha>.md` en la raíz del proyecto.
6. **Corrección:**
   - corregí directamente lo que es código del repo y no cambia el comportamiento para el usuario, y verificá que el build siga andando;
   - para todo lo que toque la base de datos en producción, el panel del hosting, claves (rotarlas), flujos de pago o el comportamiento visible, preparame el cambio (SQL, pasos) y **preguntame antes de aplicarlo**;
   - no hagas commit ni deploy sin que te lo pida.

## Los 16 puntos

1. **¿Con qué código está hecha la app?** Stack, dependencias con vulnerabilidades conocidas (`npm audit` o equivalente) y versiones muy viejas.
2. **IDOR:** ¿si cambio un ID en la URL o en una petición, leo o modifico datos de otro usuario? Revisá cada consulta que use un ID que venga del cliente y si la base o el servidor verifican el dueño (RLS, filtros por usuario, tokens no adivinables).
3. **Escalada de privilegios:**
   - ¿puedo registrarme mandando `role: admin` o un campo similar?
   - ¿el rol sale de algo que controla el usuario (metadata editable, body de la petición)?
   - ¿hay reglas que tratan a "cualquier usuario logueado" como admin?
   - ¿el registro público está abierto sin necesidad?
4. **Sesión validada en el servidor:**
   - ¿`/admin` o las rutas privadas se protegen solo ocultándolas en el frontend?
   - ¿cada endpoint o función verifica la sesión y el rol del lado del servidor?
5. **API keys en el navegador:** ¿hay claves privadas (service role, tokens de pago, OpenAI/Anthropic, SMTP, etc.) en el código que llega al navegador? Ojo con los prefijos `VITE_`, `NEXT_PUBLIC_` y `REACT_APP_`.
6. **`.env` en el historial de Git:** ¿se commiteó alguna vez un `.env` o un secreto, aunque después se haya borrado? Si hay una clave real expuesta, hay que ROTARLA: borrarla del historial no alcanza.
7. **Precio manipulable:** ¿el monto, el descuento o la cantidad salen del navegador? El servidor tiene que calcular el precio con sus propios datos.
8. **Webhook de pago falsificable:**
   - ¿se valida la firma?
   - ¿se vuelve a consultar el pago al proveedor en vez de creerle al cuerpo del POST?
   - ¿se compara el monto?
   - ¿es idempotente y tiene protección contra repeticiones?
9. **Condiciones de carrera:** ¿un cupón, stock, saldo o cobro se puede usar varias veces disparando peticiones en paralelo? Buscá operaciones del tipo "leer y después escribir" sin transacción, bloqueo o restricción única.
10. **Fuerza bruta:** códigos OTP, PIN, login, recuperación de contraseña, tokens cortos. ¿Hay límite de intentos del lado del servidor? ¿Cuánta entropía tienen los tokens?
11. **Inyección de prompts (si hay chatbot o IA):**
    - ¿el usuario puede hacer que revele el prompt de sistema, datos de otros o claves?
    - ¿el modelo puede ejecutar acciones (herramientas, consultas) sin controles?
    - ¿lo que devuelve el modelo se pinta como HTML?
12. **XSS almacenado:** todo lo que escribe un usuario y después ven otros (perfil, comentarios, reseñas, nombres) ¿se escapa antes de pintarse?
    - Buscá `innerHTML`, `dangerouslySetInnerHTML` y `v-html`.
    - Revisá que los `href` solo acepten http/https.
    - Revisá que exista una CSP sin `unsafe-inline` en `script-src`.
    - ¿Las cookies de sesión son HttpOnly?
13. **Subida de archivos:**
    - ¿se valida el tipo real del archivo y no solo la extensión?
    - ¿hay tamaño máximo?
    - ¿dónde se guarda?
    - ¿se puede subir SVG/HTML que se sirva desde tu dominio?
    - ¿un archivo subido se puede ejecutar?
14. **Inyección SQL / NoSQL:** consultas armadas concatenando texto, `EXECUTE` dinámico, `$where`, filtros que vienen crudos del cliente.
15. **Backups y ransomware:**
    - ¿hay backups automáticos de TODA la base y de los archivos?
    - ¿se guardan fuera del proveedor?
    - ¿alguna vez se probó restaurar?
    - ¿el plan del proveedor permite volver a un punto en el tiempo?
16. **Logs y detección:**
    - si alguien entra, ¿queda registro de quién cambió qué y cuándo?
    - ¿hay alertas ante fallos de firma, muchos logins fallidos o cambios de rol?
    - ¿cuánto tiempo se guardan los logs?

## Además revisá

- Cabeceras de seguridad (CSP, HSTS, X-Frame-Options, Referrer-Policy) y CORS demasiado abierto.
- SSRF: endpoints que piden una URL y la consultan desde el servidor.
- Redirecciones abiertas (parámetros tipo `?next=` o `?redirect=`).
- Mensajes de error que filtran información interna.
- MFA en las cuentas críticas (hosting, base de datos, GitHub, pasarela de pago, dominio).

Respondé en español y con lenguaje claro: lo va a leer alguien que no es experto en seguridad.
