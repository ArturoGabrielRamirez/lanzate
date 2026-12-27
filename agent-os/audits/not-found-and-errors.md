# Auditoría: 404, sin acceso y errores generales

> **Estado: terminado** (revisado el 2026-11-25). `route-boundaries` (v0.105.22), `permission-denied-coverage` (v0.105.24) y `not-found-unmatched-urls` (v0.105.25) están hechas. Lo único que queda es el `not-found` y el `error` de la tienda pública (`/s/...`), que son del compañero.

Informe del 2026-10-29, sobre `dev` v0.105.21 más `feature/route-boundaries`. Nació de que "Volver al inicio" llevaba a la landing y de la pregunta de si quedan 404 nativos de Next.

## 1. Qué cubre `feature/route-boundaries`

| Caso | Pantalla |
|---|---|
| Un `notFound()` dentro de `(private)` (tienda, orden, producto…) | `(private)/not-found.tsx`: dentro del layout (menú visible), con "Volver al panel" |
| Un `notFound()` en `[locale]` fuera de `(private)` (legal, público) | `[locale]/not-found.tsx`, con "Volver al inicio" (landing) |
| Un error al renderizar | `(private)/error.tsx` o `[locale]/error.tsx`, con Reintentar y el código de error |
| Un fallo del layout raíz | `app/global-error.tsx`, simple y bilingüe, sin estilos |
| Cargando una ruta | `(private)/loading.tsx` y `stores/[subdomain]/loading.tsx` |
| Fallo inesperado al cargar un detalle | `notFoundOrThrow`: Reintentar y no un 404 |

## 2. Dónde puede aparecer todavía el 404 o el error nativo de Next

| # | Caso | Por qué | Cómo se arreglaría |
|---|---|---|---|
| a | Una URL que no coincide con ninguna ruta (`/es/algo-raro`) | No hay `app/not-found.tsx` ni `global-not-found`; el 404 de rutas inexistentes no pasa por `[locale]/not-found.tsx` | `global-not-found.tsx` (experimental, `experimental.globalNotFound`), con su propio `html`, estilos y texto bilingüe |
| b | Tienda pública `/s/...` | Sin `not-found.tsx` ni `error.tsx` propios | Se coordina con Horacio: es su zona. Se le pasan `NotFoundState` y `RouteError` ya hechos |
| c | Recibos `(print)` | Un `notFound()` sin chrome ni botón útil | `not-found.tsx` y `error.tsx` mínimos en el grupo |
| d | "Sin permiso" | Hoy es un 404 en ~35 puntos (`if (!accessContext) notFound()`, falta de permiso, tienda cerrada). Un empleado sin permiso ve "no encontramos esta página", que es engañoso | Una pantalla 403 propia (ver 3) |
| e | Error del `[locale]/layout.tsx` o de un provider | Cae en `global-error.tsx`, sin traducciones | Aceptable; es el último recurso |
| f | Errores de acciones en el cliente | Salen como `toast.error` | Está bien así |
| g | Rutas de API | Devuelven JSON | No aplica |

## 3. Sobre "sin acceso" (el punto d)
Next 16 trae `forbidden()` y el archivo `forbidden.tsx` (403), pero requieren activar `experimental.authInterrupts` en `next.config.ts`. Con eso se puede distinguir:
- **El registro no existe, o es de otra persona** → 404 (no se revela que existe).
- **Es tuyo o de tu equipo pero no tenés permiso** (un empleado sin `can_update_orders`, por ejemplo) → 403 con "No tenés permiso para ver esto" y el botón al panel.

La decisión de producto: ¿un empleado de la tienda debe ver un 403 claro o seguir viendo un 404? Para extraños, el 404 es lo correcto.

## 4. Ramas propuestas
| Rama | Contenido | Tamaño |
|---|---|---|
| `feature/forbidden-page` | `authInterrupts`, `forbidden.tsx`, y cambiar a `forbidden()` los puntos donde la persona sí pertenece a la tienda pero le falta el permiso | M |
| `feature/global-not-found` | `global-not-found.tsx` para URLs sin ruta; `not-found.tsx` y `error.tsx` en `(print)` | S |
| Con Horacio | `not-found.tsx` y `error.tsx` de `/s/...` con los componentes globales | S |

## 5. Decisiones
1. ¿403 para empleados sin permiso (recomendado) o se mantiene el 404?
2. ¿Activamos `global-not-found` aun siendo experimental? Es la única forma de cubrir las URLs sin ruta con la interfaz de Lanzate.

## 6. Decisiones tomadas (2026-10-30)
1. **403 para empleados sin permiso: sí.** Como ya existía la pantalla `StoreAccessDenied` ("Sin acceso") en la mayoría de las secciones, no hace falta el `forbidden()` experimental de Next (`authInterrupts`). La rama `feature/permission-denied-coverage` la lleva a las cuatro pantallas que faltaban (lista de productos, detalle de sucursal, ajustes legales y cuenta de MercadoPago).
2. **URLs sin ruta: `app/not-found.tsx` estable** (no `global-not-found`, que es experimental), envuelto con `NextIntlClientProvider`. Va en `feature/not-found-unmatched-urls`, junto con `(print)`.
