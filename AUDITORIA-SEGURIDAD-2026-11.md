# Auditoría de seguridad — 16 preguntas de un atacante

**Proyecto:** Portfolio Ariel.Dev (home, panel `/admin`, portal `/cliente/<token>`, API de pagos)
**Fecha:** 30 de noviembre de 2026
**Cómo se revisó:** lectura del código (`api/`, `js/`, `supabase/*.sql`, `vercel.json`), build de producción, historial de Git y pruebas **de solo lectura** contra la base real con la clave pública (la misma que tiene cualquier visitante). No se creó, modificó ni borró nada en producción.

## Resumen

El proyecto está **bien protegido en lo grave**: pagos, webhook, datos de clientes, panel admin y portal resisten los ataques de la lista. Hay **un problema real a corregir (reseñas)** y varios ajustes menores.

| # | Severidad | Hallazgo |
|---|---|---|
| R1 | **Media** | Cualquiera puede publicar reseñas al instante, con link propio y sin límite, llamando directo a la API |
| R2 | Media-baja | Las reglas de reseñas tratan como «admin» a cualquier usuario logueado |
| R3 | Baja | `/api/marco-permite` se puede usar para consultar URLs arbitrarias (SSRF a ciegas) |
| R4 | Baja | `api/_lib.js` acepta nombres de variables con `VITE_` y cae a la clave anónima si falta la de servicio |
| R5 | Baja | Webhook: no cruza `client_id`/`kind` de la referencia con la fila; el control de monto puede saltearse en un caso borde |
| R6 | Baja | Los backups documentados solo cubren `projects` y `categories`, no clientes ni pagos; nunca se probó restaurar |
| R7 | Baja | Sin registro de auditoría ni alertas: una intrusión pasaría desapercibida |
| R8 | Info | Los `.map` (código fuente completo con comentarios) se suben al deploy y se pueden descargar |

---

## Estado de las correcciones (30/11/2026)

| # | Qué se hizo | Falta |
|---|---|---|
| R1 + R2 | `supabase/migracion-19-resenas-seguras.sql` + `js/reviews.js` (entran ocultas) + texto de `resena.html` | **Correr la migración 19 en Supabase ANTES de publicar** |
| R3 | `api/marco-permite.js`: solo dominios de `projects.demo_url`, redirecciones validadas salto por salto, IPv6 y rangos internos bloqueados. Probado. | — |
| R4 | `api/_lib.js`: secretos solo con su nombre (verificado que Vercel ya los tiene así); el error ya no lista variables | — |
| R5 | `api/mp-webhook.js`: cruza cliente/tipo de la referencia; sin monto para comparar no acredita | — |
| R6 | `supabase/backup.md` actualizado: dump mensual de toda la base + checklist de restauración | Hacer el primer dump y la prueba de restauración |
| R7 | `supabase/migracion-20-auditoria.sql` (registro de cambios en clientes, pagos y reseñas) + alertas del webhook en `audit_log` | **Correr la migración 20 en Supabase** |
| R8 | `vercel.json` borra los `.map` antes del deploy | — |

---

## Las 16 preguntas, una por una

**1. ¿Con qué código hiciste tu aplicación?**
Vite + JavaScript sin framework en el navegador, Supabase (Postgres + Auth + RLS) como backend, funciones serverless en Vercel (`/api`) para Mercado Pago. No hay servidor propio con puertos abiertos.

**2. ¿Y si cambio un ID en la URL y leo los datos de otro usuario?** — ✅ Protegido
El portal no usa IDs sino un token aleatorio de 256 bits (`gen_random_bytes(32)`), imposible de adivinar. Las tablas `clients`, `payments` y `client_tasks` tienen RLS atada a tu UID; **probado: el visitante anónimo recibe "permission denied" (42501)**. Todo el portal pasa por funciones `SECURITY DEFINER` que exigen el token; **probado: un token falso devuelve `null`**. `/cliente` manda `Referrer-Policy: no-referrer` para que el token no se filtre al hacer clic en un link externo.

**3. ¿Y si me registro mandando rol admin y escalo privilegios?** — ✅ Protegido hoy · ⚠️ R2
**Probado: el registro está desactivado** (`disable_signup: true`) y el admin se define por tu UID fijo en las policies, no por un rol que mande el usuario. **Pero** las policies de `reviews` usan `auth.uid() IS NOT NULL`: si algún día reactivás el registro, cualquier cuenta nueva podría editar y borrar reseñas. Hay que atarlas a tu UID como las demás (R2).

**4. ¿Y si entro a /admin porque nadie valida la sesión en el servidor?** — ✅ Protegido
`/admin` es una página estática: entrar no da nada. Los datos los cuida la base (RLS con tu UID) y las funciones `admin_*` tienen `REVOKE … FROM anon`. Se eliminó en agosto el backdoor `admin123`.

**5. ¿Y si saco tu API key del código que le mandas al navegador?** — ✅ Protegido · ⚠️ R4
En el bundle solo están `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (pública por diseño, la frena RLS) y `VITE_FORMSPREE_ID`. **Revisado el build: no hay service_role ni token de Mercado Pago.** Esos viven solo en `/api`. Detalle a corregir (R4): `leerConfig()` acepta `VITE_SUPABASE_SERVICE_ROLE` y `VITE_MP_ACCESS_TOKEN` como nombres alternativos (invita a cargar un secreto con el prefijo que lo publica) y, si falta la clave de servicio, usa la anónima en silencio.

**6. ¿Y si tu .env sigue vivo en el historial de Git?** — ✅ Sin fuga
`.env` sí entró en el primer commit (`e6618f8`), pero **con valores de ejemplo** («tu-anon-key…»), no claves reales. En el historial no aparecen tokens de Mercado Pago, service_role ni claves privadas. Pendiente tuyo: confirmar si el repo de GitHub `arielmartinelli/Ariel.Dev` es privado.

**7. ¿Y si edito la petición y pago el precio que yo quiera?** — ✅ Protegido
`/api/mp-crear-preferencia` **no recibe el monto**: el navegador solo dice qué cobro quiere pagar y el importe sale de la base. Además valida que el cobro exista y esté pendiente, respeta los medios de pago habilitados y usa una clave de idempotencia.

**8. ¿Y si falsifico el webhook de pago y tu app lo da por aprobado?** — ✅ Protegido · ⚠️ R5
Tres defensas:
- valida la firma HMAC `x-signature` con comparación en tiempo constante y una ventana de 5 minutos contra repeticiones;
- **vuelve a consultar el pago a la API de Mercado Pago** y no le cree al cuerpo del POST;
- compara el monto aprobado con el esperado, en pesos y en dólares.

Mejoras menores (R5):
- verificar que `client_id` y `kind` de `external_reference` coincidan con la fila;
- no acreditar si no hay contra qué comparar el monto (`amount_ars` nulo y sin `metadata.usd`).

**9. ¿Y si disparo el mismo cupón 100 veces en paralelo?** — ✅ No aplica / protegido
No hay cupones. El equivalente (crear el mismo cobro muchas veces) está cubierto:
- la clave de idempotencia hace que Mercado Pago devuelva la misma preferencia;
- el webhook es idempotente (`mp_payment_id`);
- las funciones del portal que cambian estado usan `FOR UPDATE`, que bloquea la fila.

**10. ¿Y si le hago fuerza bruta a tu código de 6 dígitos?** — ✅ No aplica
No hay códigos de 6 dígitos. Los tokens del portal son de 256 bits. El login del admin es de Supabase Auth, que tiene límites propios.

Recomendado:
- activar **MFA** en tu cuenta admin de Supabase Auth y en el dashboard de Supabase, Vercel, GitHub y Mercado Pago;
- tener presente que el limitador de `/api` es en memoria y por instancia, así que solo corta el abuso trivial.

**11. ¿Y si le inyecto instrucciones a tu chatbot?** — ✅ No aplica
No hay chatbot ni IA en el proyecto.

**12. ¿Y si meto un script en mi perfil y le robo la sesión a todo el que lo abra?** — ✅ Protegido · ⚠️ R1
Todo dato de la base se escapa con `escapeHtml` antes de pintarse (home, panel de reseñas, portal) y las URLs pasan por `safeUrl`, que solo admite http/https. Además la CSP es `script-src 'self'`: aunque se colara HTML, un `<script>` inyectado no se ejecuta. **Pero ver R1**: sin ejecutar código, cualquiera puede publicar contenido y un link propio en tu home.

**13. ¿Y si subo una webshell disfrazada de foto?** — ✅ Protegido
No hay servidor de archivos. El comprobante se guarda en la base como `data:image/(png|jpeg|webp);base64` validado por regex, con tope de 2 MB y un máximo de 5 subidas por hora. SVG está excluido a propósito. Se muestra con `<img>`, que nunca ejecuta código.

**14. ¿Y si te hago una inyección de SQL y me bajo la base completa?** — ✅ Protegido
Todo pasa por el cliente de Supabase (consultas parametrizadas) o por funciones `plpgsql` con parámetros tipados. El único SQL dinámico (`EXECUTE v_nueva`) está en dos migraciones que corrés vos a mano, no en código expuesto. Además RLS limita lo que cualquier consulta puede ver.

**15. ¿Y si te cifro todo y tus backups nunca los probaste?** — ⚠️ R6
En el plan gratuito de Supabase no hay restauración a un punto en el tiempo. `supabase/backup.md` (agosto) explica cómo respaldar **solo `projects` y `categories`**. Hoy lo valioso son `clients`, `payments` (con comprobantes) y `reviews`. Falta un dump completo periódico guardado fuera de Supabase y **una prueba de restauración** en un proyecto vacío.

**16. ¿Y si llevo 3 semanas adentro y tus logs no dicen nada?** — ⚠️ R7
Lo único que hay son los logs de las funciones de Vercel, que duran poco, y los `console.warn` del webhook. No hay tabla de auditoría (quién cambió un pago o un cliente y cuándo) ni alertas.

Recomendado:
- un trigger de auditoría en `payments` y `clients`;
- un aviso por mail o WhatsApp cuando el webhook rechace firmas o encuentre montos que no coinciden;
- revisar de vez en cuando *Authentication → Users* y *Logs* en Supabase.

---

## Hallazgos a corregir

### R1 · Reseñas publicables por cualquiera (Media)
**Qué pasa:** la policy de INSERT en `reviews` solo exige nombre y comentario. La columna `is_published` arranca en `true`, y `company_url` y el largo del texto no tienen límites en la base (los 100/1000 caracteres son solo del formulario).
**Ataque:** con la clave pública, un POST a `/rest/v1/reviews` publica al instante una reseña de 1 estrella, o una con `company_url` hacia un sitio de phishing que aparece en tu home como botón «Ver página». Se puede repetir cientos de veces.
**Arreglo (SQL):**
- la policy de INSERT exige `is_published = false`, `company_url` vacío y largos máximos (nombre ≤ 100, comentario ≤ 1000);
- `DEFAULT false` en `is_published`;
- `guardarResena()` deja de mandar `is_published: true`;
- vos publicás desde el panel (ya existe el botón).
**Decisión tuya:** esto cambia el flujo actual, en el que la reseña aparece sola sin tu revisión.

### R2 · Policies de reseñas con «cualquier logueado» (Media-baja)
Cambiar `auth.uid() IS NOT NULL` por `auth.uid() = '<tu UID>'` en las 3 policies de admin de `reviews`, igual que en `clients` y `payments`.

### R3 · SSRF en `/api/marco-permite` (Baja)
- Aceptar solo URLs que estén en `projects.demo_url`, o una lista de dominios permitidos.
- Usar `redirect: "manual"` y validar cada salto.
- Bloquear también `0.0.0.0`, IPv6 (`[::1]`, `fc00::/7`, `fe80::/10`) y `100.64.0.0/10`.
- Idealmente, resolver el DNS y validar la IP antes de pedir.

### R4 · Variables de entorno (Baja)
- En `leerConfig()`, leer solo `SUPABASE_SERVICE_ROLE` y `MP_ACCESS_TOKEN`, sin alternativas `VITE_*` y sin caer a la clave anónima.
- Contestar 503 sin listar en la respuesta los nombres de las variables que faltan (hoy se los dice a cualquiera).

### R5 · Webhook (Baja)
- Comparar `pago.client_id === clientId` y `pago.kind === kind`.
- Si no hay monto contra el cual comparar, dejar el pago «en revisión» en vez de acreditarlo.

### R6 · Backups (Baja)
- Dump completo mensual con `supabase db dump`, guardado fuera de Supabase y fuera del repo.
- Probar una restauración una vez.
- Actualizar `backup.md` para que cubra todas las tablas.

### R7 · Auditoría y alertas (Baja)
Tabla `audit_log` con un trigger en `payments` y `clients`, más una alerta ante firmas inválidas en el webhook.

### R8 · Sourcemaps (Info)
`sourcemap: 'hidden'` igual deja los `.map` en `dist/`, y Vercel los sirve. Hay dos opciones:
- borrarlos después del build, por ejemplo con un paso en `buildCommand`;
- o subirlos a una herramienta de errores y no publicarlos.
