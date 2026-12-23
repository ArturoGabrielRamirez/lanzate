# Revisión de plan, vuelta 1: el login vuelve a donde estabas, y una tienda no sirve a otra

Resultado: **CON OBSERVACIONES** (0 bloqueantes, 0 importantes, 6 menores).

## 1. Cobertura de requisitos

| Requisito (`requirements.md` sección 4 y decisiones) | Spec | Etapa |
|---|---|---|
| 1. `proxy.ts` escribe `redirect` (no `callbackUrl`), sin arrastrar otros parámetros | 4.1 (`url.search = ''`, `buildLoginRedirectValue`) | 1 |
| 2. Vuelve a la ruta pedida con correo, Google y Facebook, sin `/es/es` | 4.1 "Por qué sin idioma", "Google y Facebook"; sección 2 | 1 (tests + prueba manual 1-3) |
| 3. La ruta pasa por `resolveAuthRedirect` | 4.1 (`safeAuthRedirectValue` dentro de la función pura) | 1 |
| 4. Host de tienda: `/s/<otra>` y `/xx/s/<otra>` redirigen a la tienda propia, sin bucles; `/s/<propia>` sigue | 4.2 | 2 |
| 5. Host raíz: modo ruta sin cambios | 4.2 ("Cómo se obtiene el subdominio") | 2 (test sin subdominio) |
| 6. Invitada en pantalla ancha: botón redondo + menú, solo `Storefront*`, `StorefrontAuthLink` | 6 (`StorefrontGuestMenu`) | 3 |
| 7. Sin migraciones, sin env, sin tocar traspaso de sesión ni `lib/supabase/*` | 3, 5, 12 | todas |
| Decisión "otra tienda: redirigir, no 404" | 4.2 (307 a la raíz propia) | 2 |
| Decisión "no tocar anchos ni breakpoints" | 12 | 3 |

Todo está cubierto. El spec no reinterpreta ninguna decisión del usuario.

## 2. Verificación de los puntos pedidos

**(a) `redirect` sin idioma.** Correcto y verificado.
- `proxy.ts:71` ya calcula `pathnameWithoutLocale` con `getPathnameWithoutLocale` (`routeGuards.ts:76-87`). Valores sin idioma coinciden con el resto de los caminos: `handle-login.action.ts:117-124`, `handle-google-login.action.ts:55-58` y `app/auth/callback/route.ts:194-244` (`/${locale}${destinationPath}`, y `accept-terms` recibe la ruta sin idioma). `LoginForm.tsx:65-67` + el `useRouter` de next-intl anteponen el idioma una sola vez, así que no queda `/es/es`.
- `login/page.tsx:34` vuelve a pasar el valor por `safeAuthRedirectValue`. Es defensa doble, bien. Solo hay un sitio donde se valida el valor que escribe el proxy (la función pura).
- `url.searchParams.set` codifica el valor; los `%2F %3F %3D %26` esperados en los tests son los que genera `URLSearchParams`.
- Tope 1024: coherente con `STORE_SESSION_NEXT_MAX_LENGTH` (`store-session.constants.ts:49`).

**(b) Redirección de otra tienda.** Correcta.
- Sin bucles: el destino `/<locale>` no matchea `/s/`; en la segunda vuelta `shouldExcludeFromSubdomainRouting('/en')` es falso y se reescribe a `/en/s/<sub>/` (`proxy.ts:45-60`).
- `/s/<propia>` devuelve `null` y sigue excluida como hoy. Host raíz: `extractSubdomain` da `null` (`extractSubdomain.ts:50-97`), el bloque no corre.
- `/api`, `/_next`, estáticos y `/auth/*`: no empiezan por `/s/`; además `api`, `_next/*`, `auth/callback|confirm|store-session` y las imágenes ni pasan por el proxy (matcher `proxy.ts:153-158`). El matcher no cambia: bien.
- Orden: el chequeo va antes del paso 0 y solo depende de `subdomain` y `pathname`, ya calculados en `proxy.ts:40-43`. No se pierde ningún refresco relevante al no llamar `updateSession`: ese refresco solo reescribe cookies cuando el access token venció, y si no se llama no se consume el refresh token; el pedido siguiente (reescrito) lo hace. Además la ruta de login protegida de hoy (`proxy.ts:102-108`) ya devuelve el redirect sin copiar cookies, así que no se introduce un patrón nuevo.
- Todas las rutas internas que arman `/s/...` usan el subdominio propio (`storefront-order-url.ts:11`, `digital-download-url.ts:12`, `build-storefront-url.ts:9`, `my-orders/page.tsx:51,67`, `profile/page.tsx:57,73`). `store-card.tsx:309` y `profile-tabs.tsx:125` corren en el host raíz (modo ruta). No encontré un camino legítimo que sirva `/s/<otra>` desde un host de tienda.

**(c) Componente de invitada.** Bien armado.
- Usa solo `StorefrontButton`, `StorefrontDropdownMenu*` y `StorefrontAuthLink` (hecho igual en `storefront-mobile-menu.tsx:113`); `StorefrontAuthLink` esparce `...anchorProps` y React 19.2 pasa `ref` como prop, así que `StorefrontDropdownMenuItem asChild` anda.
- `accountMenu.title` existe en es («Mi cuenta», `es.json:7279`) y en en («My account»); `accountMenu.login` es el único texto nuevo, con paridad. Se elimina el `aria-label="Iniciar sesión"` fijo en español (mejora).
- El drawer angosto no se toca (`lg:hidden`). `storefront-logout-menus.test.tsx` no importa el header ni el componente nuevo: no se afecta.
- Los imports que el spec manda quitar del header (`UserRound`, `StorefrontAuthLink`, `StorefrontButton`) solo se usan en `:179-183`: es correcto.

**(d) Tests.**
- Verificado: `__tests__/proxy/subdomain-routing.test.ts` define `extractSubdomain` y demás **adentro** del archivo (línea ~21 en adelante) y solo importa `bun:test`. No prueba código real: la afirmación del spec es cierta.
- Verificado con el comando de la guía: los filtros `proxy`, `subdomain`, `storefront-logout` y `auth-redirect` listan solo los archivos que el plan dice, sin `.integration.` ni `dbtest`.
- Verificado con Bun: `new NextRequest(new URL(...), { headers: { host } })` conserva el header `host` (y sin él, `host` es `null`, como en los 7 tests existentes). El supuesto de `tasks.md` se cumple.

**(e) Zonas que no se tocan.** `lib/supabase/*`, `/auth/store-session/*` y la base: ninguna aparece en la lista de archivos. Sin migraciones. Bien.

## 3. Hallazgos

1. **menor** — `spec.md` 4.1 / `tasks.md` etapa 1: la función dice «si la ruta con query pasa del tope devuelve solo la ruta», pero la tabla de la sección 8 (línea 178) también manda «solo la ruta» cuando el valor con query «no es seguro». Un `\` crudo en la query (el parser de URL no lo codifica) hace que `resolveAuthRedirect` rechace todo el valor (`resolve-auth-redirect.ts:28`). Propuesta: en 4.1 decir explícito que si ruta+query no pasa `safeAuthRedirectValue` se reintenta con la ruta sola, y agregar al test un caso con `\` en la query.
2. **menor** — `spec.md` 4.1: el tope de 1024 se aplica a ruta+query pero no a la ruta sola. Una ruta de miles de caracteres viajaría entera en la dirección de login. Propuesta: si la ruta sola supera `LOGIN_REDIRECT_MAX_LENGTH`, devolver `undefined`; sumar el caso al test.
3. **menor** — `spec.md` 4.2: la regex acepta cualquier `[a-z]{2}` como idioma. Para `/ab/s/otra` el destino sería `/ab`, que el paso 0 reescribe a `/ab/s/<sub>/` (404 de idioma no soportado). Es el mismo comportamiento que ya tiene `proxy.ts:47-49` para idiomas inválidos, pero ya que se escribe código nuevo conviene usar `routing.locales` y caer en `routing.defaultLocale` si no es válido.
4. **menor** — `spec.md` 4.2: no queda claro que `subdomain` también se compara en minúsculas (solo se dice del segmento). Propuesta: `segment.toLowerCase() === subdomain.toLowerCase()` y un caso de test con mayúsculas en el host.
5. **menor** — `tasks.md` etapa 2, test de la función: nombrar el archivo `get-foreign-store-redirect-path.test.ts` hace que un filtro `foreign` (nombre de la ruta) también agarre `__tests__/features/cash-registers/close-foreign-cash-shift-dialog.test.tsx`. No es peligroso (ni integration ni dbtest), pero la regla de la etapa dice usar el filtro `subdomain`/`proxy`; aclarar que se corre el archivo por ruta completa.
6. **menor** — `spec.md` 6: el icono del disparador se fija en `h-5 w-5` «como el drawer», pero el botón gemelo (`storefront-account-menu.tsx:46-51`) usa `h-4 w-4` para `UserRound`. Para que el botón sea idéntico al de cuenta (requisito 6) conviene `h-4 w-4`; es decisión visual para la prueba manual 1 de la etapa 3.

No hay hallazgos sobre concurrencia, permisos, modelo de datos ni sin conexión: el trabajo es solo proxy, funciones puras y un componente de interfaz.

## 4. Etapas

- Cada etapa deja la app andando y se puede mergear sola. Las etapas 1 y 2 tocan `proxy.ts` en bloques separados (riesgo de merge ya anotado en el plan).
- Tamaño razonable (0,5 jornada cada una). Los tests alcanzan: función pura + proxy real con `NextRequest`, y render de componente con `render-with-intl` sin mockear `next-intl`.
- Simplicidad: no encontré nada agregado sin que un requisito lo pida; `LOGIN_REDIRECT_MAX_LENGTH` y las dos funciones puras se justifican.

## 5. Preguntas para el usuario

Ninguna.

## 6. Archivos tocados

Solo este informe: `C:\Users\user\code\NextJS\lanzate\agent-os\specs\2026-11-29-login-redirect-param\reviews\plan-review-1.md`.

## Conclusión

**CON OBSERVACIONES.** Sin bloqueantes ni importantes; los seis menores se pueden resolver al implementar o con un retoque corto del spec.
