# Tareas: el login vuelve a donde estabas, y una tienda no sirve a otra

Plan aprobado: 2026-12-01 (una vuelta de revisión, solo menores, resueltos). Rama `fix/login-redirect-param`. Diseño en `spec.md`. Tres etapas, cada una se puede mergear sola y deja la app andando.

Reglas de tests para todas las etapas: solo unitarios. Nunca `*.integration.test.ts`, nunca `bun run test` sin filtro. Antes de cada filtro, listar lo que agarra con el comando de `agent-os/standards/feature-pipeline.md` (sección 4). Hoy: `proxy` -> `__tests__/proxy/proxy.test.ts`, `__tests__/proxy/subdomain-routing.test.ts`, `__tests__/features/auth/store-session/proxy-matcher.test.ts`; `auth-redirect` -> `__tests__/features/auth/resolve-auth-redirect.test.ts`; `storefront-logout` -> `__tests__/features/storefront/storefront-logout-menus.test.tsx`.

## Etapa 1: el login vuelve a la página pedida

Estado: hecha (2026-12-02, c65b7024b; revisión de código 1: LISTO, `reviews/stage-1-code-review-1.md`; tests: `reviews/stage-1-tests-1.md`, 11 + 36 + 14 en verde; prueba manual aprobada, `reviews/stage-1-manual-1.md`)
**Depende de:** nada
**Objetivo:** el proxy escribe `redirect` (sin idioma, sin arrastrar otros parámetros) y, tras iniciar sesión, se vuelve a la ruta pedida.

**Tareas**
- [x] `features/auth/constants/routes.ts`: agregar `LOGIN_REDIRECT_MAX_LENGTH = 1024`.
- [x] `features/auth/utils/build-login-redirect.ts` (nuevo): `buildLoginRedirectValue(pathnameWithoutLocale, search)`; ruta + query, validada con `safeAuthRedirectValue`; si la ruta sola pasa del tope, `undefined`; si ruta+query pasa del tope o no es segura (p. ej. `\` crudo), reintenta con la ruta sola; si esa tampoco es segura, `undefined`.
- [x] `proxy.ts:101-108`: URL de login limpia (`url.search = ''`), `redirect` con el valor anterior, sin `callbackUrl`; actualizar el comentario.
- [x] Revisar que no queda otra escritura de `callbackUrl` en el código de la app (`Grep`; ignorar `.claude/worktrees` y `backup`).

**Criterio de terminado:** `/en/dashboard/stores?tab=2` sin sesión redirige a `/en/login?redirect=%2Fdashboard%2Fstores%3Ftab%3D2` (solo ese parámetro); `bunx tsc --noEmit` y `bunx eslint` sin errores nuevos; tests de la etapa verdes.

**Tests de la etapa** (los escribe `feature-tester`)
- `__tests__/features/auth/build-login-redirect.test.ts` (nuevo): con query, sin query, ruta+query de más de 1024 (cae a la ruta sola), ruta sola de más de 1024 (`undefined`), `\` crudo en la query (cae a la ruta sola), `//evil.com`, vacío, y el resultado pasa por `resolveAuthRedirect` como `kind: 'path'`.
- `__tests__/proxy/proxy.test.ts` (ampliar): redirect con `redirect=`, sin `callbackUrl`; query de la página viaja dentro del valor y `message=` de la URL original no es parámetro de login; sin idioma en el valor (no queda `/es/es`); los 7 casos existentes siguen verdes.
- Siguen pasando: `proxy.test.ts`, `proxy-matcher.test.ts`, `resolve-auth-redirect.test.ts`.

**Prueba manual** (la hace el usuario)
1. Cerrar sesión. Abrir `http://localhost:3000/es/dashboard/stores`. Iniciar sesión con correo: tiene que terminar en `/es/dashboard/stores` (no en `/es/dashboard`, no en `/es/es/...`).
2. Repetir en `/en/profile`: vuelve a `/en/profile`.
3. Repetir con Google y con Facebook.
4. Abrir `http://localhost:3000/es/dashboard?message=hola` sin sesión: la dirección de login tiene solo `redirect=`, sin `message`.

## Etapa 2: un host de tienda no sirve otra tienda

Estado: hecha (2026-12-07, 1f7f83c5c; revisión de código 1: LISTO, `reviews/stage-2-code-review-1.md`; tests: `reviews/stage-2-tests-1.md`, 14 + 43 en verde; prueba manual aprobada, `reviews/stage-2-manual-1.md`)
**Depende de:** nada (se puede mergear antes o después de la 1; las dos tocan `proxy.ts` en lugares distintos)
**Objetivo:** en `<tienda>.localhost` / `<tienda>.lanzate.app`, `/s/<otra>` y `/xx/s/<otra>` redirigen a la raíz de la tienda propia.

**Tareas**
- [x] `features/subdomain/utils/getForeignStoreRedirectPath.ts` (nuevo): función pura del `spec.md` 4.2 (idioma opcional validado contra `routing.locales`, con `routing.defaultLocale` si no es válido; subdominio y segmento comparados ambos en minúsculas y decodificados; `null` para la propia o para rutas que no son `/s/`).
- [x] `features/subdomain/utils/index.ts`: exportarla.
- [x] `proxy.ts`: antes del paso 0 (`:45`), si hay subdominio y la función devuelve ruta, `NextResponse.redirect` (307) con esa ruta y sin query; comentar la cabecera.
- [x] Confirmar leyendo el código que `StorefrontAccountMenu` y `StorefrontMobileMenu` hacen `router.push('/s/<propia>')` y que sigue sirviendo (la función devuelve `null`).

**Criterio de terminado:** en el host de una tienda `/en/s/test` va a `/en` y sirve la tienda propia; `/s/<propia>` anda; en `localhost:3000` `/es/s/test` sirve la tienda `test` como hoy; sin bucles; tsc y eslint sin errores nuevos.

**Tests de la etapa**
- `__tests__/features/subdomain/get-foreign-store-redirect-path.test.ts` (nuevo): `/s/otra`, `/en/s/otra`, `/es/s/otra/products?x`, `/s/` vacío, `/en/s/propia`, `/s/Propia`, subdominio con mayúsculas (`Propia` contra `/s/propia`), `/ab/s/otra` (-> `/es`, no `/ab`), `/s/%ZZ`, `/en/login`, `/` (devuelven `/es`, `/en`, `/es`...; `null` en los demás). **Correr este test por ruta completa** (`bun test __tests__/features/subdomain/get-foreign-store-redirect-path.test.ts`): el filtro `foreign` también agarra `__tests__/features/cash-registers/close-foreign-cash-shift-dialog.test.tsx`.
- `__tests__/proxy/proxy.test.ts` (ampliar): pedidos con header `host: lo-de-mauri.localhost:3000`: `/en/s/test` -> 307 a `/en`; `/s/test` -> `/es`; `/en/s/lo-de-mauri` -> no es redirección; mismo pedido en `localhost:3000` -> no es redirección; la ruta destino no vuelve a redirigir.
- Siguen pasando: `proxy.test.ts`, `proxy-matcher.test.ts`. (`subdomain-routing.test.ts` prueba copias locales; no cuenta.)

**Prueba manual**
1. `http://lo-de-mauri.localhost:3000/en/s/test`: termina en `http://lo-de-mauri.localhost:3000/en` con la tienda «lo-de-mauri».
2. `http://lo-de-mauri.localhost:3000/s/test`: termina en `/es` de la tienda propia.
3. `http://lo-de-mauri.localhost:3000/en/s/lo-de-mauri`: se queda ahí y anda.
4. Con sesión en la tienda, usar el menú de cuenta (Mis pedidos, Perfil, Cerrar sesión): sigue andando.
5. `http://localhost:3000/es/s/test`: sirve la tienda `test` (modo ruta, sin cambios).

## Etapa 3: control de invitada igual al de cuenta

Estado: hecha (2026-12-07, a87e9b9b4; revisión de código 1: LISTO, `reviews/stage-3-code-review-1.md`; tests: `reviews/stage-3-tests-1.md`, 3 + 3 en verde; prueba manual aprobada, `reviews/stage-3-manual-1.md`)
**Depende de:** nada
**Objetivo:** en pantalla ancha, quien no inició sesión ve un botón redondo con menú desplegable («Iniciar sesión»), como el de cuenta.

**Tareas**
- [x] `messages/es.json` y `messages/en.json`: agregar `storefront.header.accountMenu.login` («Iniciar sesión» / «Log in»), al lado de `logout`.
- [x] `features/storefront/components/storefront-guest-menu.tsx` (nuevo, `'use client'`): `StorefrontDropdownMenu*` + `StorefrontButton size="icon"` redondo + `UserRound` con `h-4 w-4` (como el botón de cuenta); un ítem con `StorefrontAuthLink page="login"` y `LogIn`; `aria-label` con `accountMenu.title`.
- [x] `features/storefront/components/storefront-header.tsx:178-185`: usar `<StorefrontGuestMenu />`; quitar imports sin uso (`UserRound`, `StorefrontAuthLink`, `StorefrontButton`); actualizar el comentario de cabecera.
- [x] Verificar con los grep de la sección 8 de `agent-os/audits/storefront-ui-components.md` que no entró ningún elemento nativo ni componente global del admin.

**Criterio de terminado:** a ≥ 1024 px el invitado ve el mismo botón redondo que quien tiene sesión; al hacer clic se abre un menú con «Iniciar sesión»; a < 1024 px el drawer sigue igual; tsc y eslint sin errores nuevos; textos en los dos idiomas.

**Tests de la etapa**
- `__tests__/features/storefront/storefront-guest-menu.test.tsx` (nuevo, con `render-with-intl` y `mock-barrel-exports` si hace falta; sin mockear `next-intl`): el botón se llama «Mi cuenta»; al abrir aparece «Iniciar sesión» como enlace con `href` que contiene `/login` o `/auth/store-session/start`; no aparece «Cerrar sesión».
- Sigue pasando: `storefront-logout-menus.test.tsx`.

**Prueba manual**
1. Sin sesión, en `http://test.localhost:3000/es` a ancho completo: botón redondo con el icono de usuario (no un icono suelto). Clic: menú con «Iniciar sesión».
2. Clic en «Iniciar sesión»: llega al login y, tras iniciar sesión, vuelve a la tienda.
3. Achicar la ventana a menos de 1024 px: el drawer (Inicio, Productos, Iniciar sesión) sigue como antes.
4. Con sesión: el botón y el menú de cuenta no cambiaron.
5. Cambiar a inglés: el menú dice «Log in».
6. Probar con teclado: Tab hasta el botón, Enter abre, Esc cierra.

## Estimación

| Etapa | Archivos de código | Estimación |
|---|---|---|
| 1 | 3 (routes.ts, build-login-redirect.ts, proxy.ts) | 0,5 jornada |
| 2 | 3 (getForeignStoreRedirectPath.ts, utils/index.ts, proxy.ts) | 0,5 jornada |
| 3 | 4 (guest-menu, header, es.json, en.json) | 0,5 jornada |
| **Total** | 10 archivos de código, 4 de tests nuevos o ampliados | **~1,5 jornadas**, más una vuelta de revisión de plan y de código por etapa |

Supuestos: no aparecen casos del proxy que obliguen a tocar el matcher; el `NextRequest` de los tests acepta el header `host` (si no, se arma el pedido con una URL de `*.localhost`); `StorefrontAuthLink` anda como hijo de `StorefrontDropdownMenuItem asChild` (ya anda dentro del drawer; si el foco de Radix falla, se envuelve en un `StorefrontLink`).

## Riesgos

- **Duplicar el idioma** si alguien cambia el valor a ruta con idioma: lo cubre el test de la etapa 1.
- **Bucle de redirecciones** en la etapa 2: el destino nunca matchea `/s/`; lo cubre el test.
- **Choque de merge en `proxy.ts`** entre las etapas 1 y 2 (zonas distintas del archivo): mergear una y rebasar la otra.
- **`__tests__/proxy/subdomain-routing.test.ts` no prueba código real:** no hay que confiar en que "pasa".
- **Zona de Horacio:** la etapa 3 toca la tienda pública; avisarle antes.
