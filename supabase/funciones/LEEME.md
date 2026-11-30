# Funciones de la base: una por archivo

Las funciones que cambian seguido viven acá, **completas**, un archivo por función.
Ese archivo es la única fuente de verdad: para cambiar la función se edita el
archivo y se corre entero en Supabase (SQL Editor → pegar → Run).

| Archivo | Qué es |
|---|---|
| `portal_obtener.sql` | Todo lo que ve el cliente en su portal (`/cliente/<token>`) |

Las migraciones (`../migracion-NN-*.sql`) siguen para los cambios de tablas,
columnas y permisos. Pero una función que ya tiene su archivo acá **no se
vuelve a copiar en una migración** ni se parchea con `regexp_replace`.

Las reglas de cobro (`cobro_a_pagar`, `todo_saldado`) están en
`../migracion-21-reglas-de-cobro.sql`, que es donde nacieron.
