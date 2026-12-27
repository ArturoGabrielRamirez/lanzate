# Etapa 3: revisión de código, vuelta 2

Fecha: 2026-11-27. Rama: `feature/store-session-connect`. Los cambios siguen sin commitear.

Esta vuelta solo revisa las correcciones pedidas en `stage-3-code-review-1.md`.

**Resultado: LISTO.** No hay hallazgos bloqueantes ni importantes. Quedan dos menores, que no hace falta cambiar. La etapa pasa a `en tests`.

## Qué se revisó

- `features/storefront/utils/storefront-auth-url.ts`: `buildNextPath`, que es nuevo.
- `features/auth/services/start-store-session.service.ts`: `stripNoticeParam`, en el paso 3.
- `messages/en.json` y `messages/es.json`: `storefront.sessionNotice`.
- `spec.md`, "Lo que cambió al implementar", etapa 3.
- Como contexto: `features/auth/utils/store-session-next.ts`, `store-session.schema.ts`, `issue-store-session.service.ts` (cómo trata `next`) y `storefront-auth-link.tsx`.

## Verificación

- **`bunx tsc --noEmit`:** 0 errores en todo el repo. Se usó un tsconfig temporal que excluye `.next`, con un `.d.ts` de referencias a `next`. Los dos archivos se borraron.
- **`bunx eslint`:** limpio sobre los 12 archivos de código de la etapa.
- **`bun run test auth/store-session`:** el filtro toma 16 archivos y ninguno es `.integration.`. Pasan los 16 archivos y los 519 tests.
- **`bun test` sobre otros archivos:**
  - `storefront-auth-url.test.ts`: 4 pasan y fallan 3, los tres casos esperados de "store on its own subdomain". Los reescribe el tester.
  - `get-request-origin.test.ts` (6), `__tests__/features/auth/pages.test.tsx` (8) y `features/storefront/__tests__/buyer-orders-pages.test.ts` (8): todos pasan.
- **Prueba con `bun` sin base ni red:** un script temporal en la raíz, ya borrado, llamó a `buildStorefrontAuthUrl` con `appUrl = https://lanzate.app`. También probó una copia literal de `stripNoticeParam`, que no se exporta, encadenada con el `sanitizeStoreSessionNext` real.

## Resultados

### 1. `auth_notice` fuera del `next`

**En el navegador (`buildNextPath`).** Cada caso es la query de `https://shop.lanzate.app` y el `next` que se arma:

| Query de entrada | `next` | Comentario |
|---|---|---|
| `/es?auth_notice=x` | `/es` | |
| `/es?a=1&auth_notice=x&b=2` | `/es?a=1&b=2` | Mantiene el orden. |
| `/es?auth_notice=x&auth_notice=y` | `/es` | `delete` quita todas las repeticiones. |
| `/es?auth_notice` | `/es` | |
| `/es?AUTH_NOTICE=x` | igual | No se toca. |
| `/es?x=auth_notice` | igual | No se toca. |
| `/es/p#frag` | `/es/p` | |
| `/es?auth_notice=x#frag` | `/es` | El fragmento nunca viajó; ya pasaba antes. |
| `/es?q=a%20b&r=c+d` | igual | Sin `auth_notice`, no se recodifica. |
| `/es?q=~!'()*` | `/es?q=~!%27()*` | Lo normaliza `URL`, no `buildNextPath`. |
| `/es?q=a%20b&r=c+d&auth_notice=x` | `/es?q=a+b&r=c+d` | |
| `/es?q=~!'()*&auth_notice=x` | `/es?q=%7E%21%27%28%29*` | |
| `/es?q=%zz&auth_notice=x` | `/es?q=%25zz` | |
| `/es?q=a%2Bb&auth_notice=x` | `/es?q=a%2Bb` | El `+` literal se conserva. |
| `/es?a=1&&b=2&auth_notice=x` | `/es?a=1&b=2` | Se pierde el par vacío. |

**Recodificar con `URLSearchParams` no cambia el significado.** Cuando se quita `auth_notice`, el resto de la query se reescribe en formato `application/x-www-form-urlencoded`:
- `%20` pasa a `+`, y `URLSearchParams` lee los dos como espacio;
- `~ ! ' ( )` pasan a `%XX` y se decodifican igual;
- `%zz` pasa a `%25zz`, y las dos formas se leen como `%zz`;
- un `+` literal (`%2B`) se conserva.

La app y Next leen la query con `searchParams`, así que el valor de cada parámetro es el mismo. Solo cambiaría para código que leyera `location.search` en crudo. Además, el aviso llega en la práctica a `/{locale}?auth_notice=…`, la portada sin otros parámetros (`buildStoreHomeUrl`).

Filtrar los pares sin recodificar el resto sería más fiel, pero no vale la complejidad. Queda anotado en "Lo que cambió al implementar".

**En el servidor (`stripNoticeParam` después de `sanitizeStoreSessionNext`):**

| `next` recibido | Resultado |
|---|---|
| `/es?auth_notice=x` | `/es` |
| `//evil.com?auth_notice=x` | El saneo devuelve `null`, `stripNoticeParam` devuelve `null` y se va a `/{locale}`. |
| `/es//x?auth_notice=x` | `/es//x`. El camino es el mismo que antes del corte. |
| `/%2F%2Fevil.com?auth_notice=1` | `/%2F%2Fevil.com`. Lo aceptaba el saneo desde antes y queda en el origen de la tienda. |
| `/es?next=//evil.com&auth_notice=1` | `/es?next=%2F%2Fevil.com` |
| `/es/auth_notice`, `/es?x=auth_notice` | Sin cambios. |

**La garantía del saneo se mantiene:**
- `stripNoticeParam` corta en el primer `?` y devuelve el camino sin tocarlo (`next.slice(0, queryAt)`). No puede agregar `//` al principio ni cambiar el origen.
- La query reescrita solo tiene caracteres codificados, sin `\` ni `#`.
- En todos los casos, volver a pasar el resultado por `sanitizeStoreSessionNext` da lo mismo, y `new URL(resultado, tienda).origin` es la tienda.
- `issue` vuelve a sanear `next`: es una segunda barrera.

**Con el enlace del encabezado viejo** (el que se armó antes del `router.replace`, hallazgo 1 de la vuelta 1): `buildNextPath` ya quita el parámetro de la dirección con que se armó, así que el `next` sale sin aviso. Queda resuelto.

### 2. `next` largo

El tope sale de `STORE_SESSION_NEXT_MAX_LENGTH`, la misma constante que usan `startStoreSessionQuerySchema` e `issueStoreSessionQuerySchema` y `sanitizeStoreSessionNext`. El número no se repite.

| Caso | Largo | Resultado |
|---|---|---|
| Camino y query | 1024 (el tope) | Se manda completo (1024). |
| Camino y query | 1025 | Solo el camino (`/es/s/shop/p`). |
| Camino solo | 1024 | Se manda el camino (1024). |
| Camino solo | 1025 | `/es` |
| Query de 1024 más `&auth_notice=store_session_failed` | más de 1024 | Primero se quita el aviso, después se mide: entra completo (1024). |

### 3. Inglés

- En `en.json`, los cuatro textos de `storefront.sessionNotice.*` dicen "Tap “Log in”", igual que el botón (`storefront.header.mobileMenu.login` = "Log in").
- `es.json` no cambió respecto de la vuelta 1.
- Las claves son las mismas en los dos idiomas: no hay ninguna que esté en uno solo.

### 4. Decisión sobre `my-orders` y `profile`

Está anotada en `spec.md`, "Lo que cambió al implementar", etapa 3, en el punto del hallazgo 5. La razón es buena: el aviso diría que falló el traspaso cuando la causa es otra.

### 5. Los otros llamadores no cambian

Comparado contra la vuelta 1:

| Caso | Resultado |
|---|---|
| Mismo host (`https://lanzate.app/es/s/shop/x?auth_notice=y`) | `/es/login?redirect=%2Fs%2Fshop%2Fx%3Fauth_notice%3Dy`, igual que `buildLegacyStorefrontAuthUrl`. |
| Vista previa de Vercel (`lanzate-git-x.vercel.app`) | El enlace absoluto a `https://lanzate.app/en/signup?redirect=…`, como siempre. |
| Local en el mismo host (`localhost:3000/es/s/shop?a=1`) | `/es/login?redirect=%2Fs%2Fshop%3Fa%3D1` |
| Local en subdominio (`shop.localhost:3000/es?a=1&auth_notice=z`) | `start?next=%2Fes%3Fa%3D1&locale=es&page=login` |

`buildNextPath` solo corre en la rama del traspaso. En la rama de siempre se deja el `auth_notice` en el `redirect`, y está bien: en un host que no es tienda nunca se pone el aviso, porque `buildStoreHomeUrl` solo se usa con `store.origin`.

## Hallazgos

1. **Menor, no hace falta cambiarlo.** `features/auth/services/start-store-session.service.ts:54-63`.
   - **El problema:** en el servidor, quitar el aviso puede alargar el `next`. Recodificar `~ ! ' ( )` suma 2 caracteres por cada uno. Si un `next` de casi 1024 caracteres trae `auth_notice` y más de 6 o 7 de esos caracteres, el resultado puede pasar de 1024.
   - **Qué pasaría:** `issue` rechaza la query en el esquema (paso 2) y la persona termina en la portada de la raíz, no en la tienda.
   - **Por qué no hace falta cambiarlo:** solo pasa con una dirección armada a mano o guardada de antes. Desde la tienda, el navegador ya quita el aviso y mide después de recodificar.
   - **Si se quisiera cerrar:** devolver el `next` original cuando el recortado sea más largo, o caer en `/{locale}` si pasa el tope.
2. **Menor, solo documentación.** En `spec.md`, la lista de correcciones de la etapa 3 numeraba "Hallazgo 2" y "Hallazgo 3" para lo que en `stage-3-code-review-1.md` son los hallazgos 3 (`next` largo) y 4 (inglés). Esta revisión lo corrigió.

## Preguntas para el usuario

Ninguna.

## Documentación actualizada en esta revisión

- `tasks.md`: la etapa 3 queda `en tests`. Las casillas no cambian: todas las marcadas están hechas, y la de A1 sigue abierta porque es para antes de mergear.
- `spec.md`:
  - la línea `Estado` y la lista de revisiones de la cabecera;
  - en "Lo que cambió al implementar", la numeración de los hallazgos 3 y 4 y una línea sobre la recodificación de la query.
- `agent-os/refactor-log.md`, `agent-os/audits/*.md` y `docs/*.md`: sin cambios. Esta vuelta no toca nada citado ahí.
