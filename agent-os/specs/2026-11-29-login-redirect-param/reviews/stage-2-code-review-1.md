# Etapa 2: revisión de código, vuelta 1 (2026-12-02)

Archivos revisados (sin commitear): `features/subdomain/utils/getForeignStoreRedirectPath.ts` (nuevo), `features/subdomain/utils/index.ts`, `proxy.ts`. Rama `fix/foreign-store-redirect`.

## Resultado: LISTO

No hay bloqueantes ni importantes. Quedan tres menores: ninguno pide cambios en esta etapa.

## 1. Fidelidad al plan (spec 4.2 y «Cambios por revisión 1»)

- `getForeignStoreRedirectPath(pathname, subdomain)` (`getForeignStoreRedirectPath.ts:28-52`) usa la regex del spec, `^(?:/([a-z]{2}))?/s/([^/]*)(?:/.*)?$` (`:10`).
  - Decodifica el segmento dentro de un `try`. Si la decodificación falla, compara el texto crudo.
  - Compara el segmento y el subdominio, los dos en minúsculas (punto 4 de la revisión 1).
  - Valida el idioma contra `routing.locales` y, si no es válido, usa `routing.defaultLocale` (punto 3).
  - Devuelve `/<locale>` o `null`.
- La exporta `features/subdomain/utils/index.ts:8`.
- `proxy.ts:49-59` coincide con el bloque del spec:
  - corre antes del reescrito del paso 0;
  - solo corre si hay subdominio;
  - hace `clone()`, cambia `pathname`, limpia la query con `url.search = ''` y responde con `NextResponse.redirect`, que da 307;
  - no llama a `updateSession`.
- El comentario de cabecera de `proxy.ts` está actualizado (`:25-26`).
- No se tocaron `shouldExcludeFromSubdomainRouting.ts` ni el matcher.
- No hay nada que falte ni que sobre. No hace falta «Lo que cambió al implementar».

## 2. Verificación en el código real

### Sin bucles

- La redirección lleva a `/es` o `/en`, que no coinciden con la regex. En la vuelta siguiente la función devuelve `null` y `shouldExcludeFromSubdomainRouting('/es')` da `false`.
- Por eso el pedido cae en el reescrito de `proxy.ts:61-75`. Para `/es`, `localeMatch[2]` es `undefined` y el reescrito queda en `/es/s/<sub>/`, la tienda propia.

### Cobertura completa de lo excluido

Todo lo que `shouldExcludeFromSubdomainRouting` deja pasar sin reescribir por ser una ruta de tienda (`/^\/s\//` y `/^\/[a-z]{2}\/s\//`) también coincide con la regex nueva. La regex nueva es un superconjunto de esas dos. Entonces, en un host de tienda, ninguna ruta `/s/...` o `/xx/s/...` de otra tienda llega a servirse.

### `/s/<propia>` sigue andando

- Estos caminos usan siempre el subdominio de la tienda que se está viendo, así que la función devuelve `null`:
  - `router.push` en `storefront-account-menu.tsx:38` y `storefront-mobile-menu.tsx:35`;
  - `checkout-form.tsx:378,400`;
  - los enlaces de `storefront-header.tsx`, `cart-drawer.tsx`, `storefront-order-card.tsx`, `storefront-order-summary.tsx`, `storefront-footer.tsx`, etc.;
  - los `redirect()` de `my-orders/page.tsx:51,67` y `profile/page.tsx:57,73`.
- `/s/<propia>` sin idioma: la función devuelve `null`, el reescrito la excluye como antes y next-intl la manda a `/es/s/<propia>`, igual que hoy.

### No encontré flujos legítimos que sirvan `/s/<otra>` desde un host de tienda

Lo busqué con `Grep` sobre `'/s/` y `/s/${`.

- **Mercado Pago.** `get-storefront-mp-payment-link.service.ts:87` arma los `back_urls` con `buildStorefrontOrderUrl(subdomain, …)` (`storefront-order-url.ts:11`), que da `https://<sub>.<ROOT>/s/<sub>/orders/<id>`: el mismo host y la misma tienda.
- **Mails.** Usan los mismos constructores, que siempre ponen el host y la ruta de la misma tienda:
  - `send-order-confirmation-email.service.ts:28,35` con `withEmailLocale`;
  - `expire-reservations.service.ts:106`;
  - `build-storefront-url.ts:9`;
  - `digital-download-url.ts:12`;
  - `app/api/storefront/downloads/[token]/route.ts:42`.
- **Enlaces de la raíz a una tienda.**
  - `store-card.tsx:309` (panel) y `profile-tabs.tsx:125`, que solo se usa en `/u/[username]`.
  - Las dos páginas viven en el host raíz. En un host de tienda, `/u/...` se reescribe a la tienda y esas páginas no se sirven ahí.
- **`/auth/store-session/*`.** No pasa por el proxy (matcher, `proxy.ts:174`). El `next` que arma `StorefrontAuthLink` es de la tienda propia. Si llegara un `next` de otra tienda, ahora termina en la raíz propia, que es lo deseado.
- **Host raíz.** `extractSubdomain` devuelve `null` para:
  - `localhost:3000` y `127.0.0.1`;
  - `lanzate.app` y `www.lanzate.app`;
  - `*.vercel.app` sin `---`.

  En esos casos el bloque no corre y el modo ruta no cambia.

### Casos raros

Los probé con `bun` sobre la función real y `shouldExcludeFromSubdomainRouting`, sin base de datos.

| Ruta (subdominio `mine`) | Resultado | Excluida del reescrito |
|---|---|---|
| `/s/otra` | `/es` | sí |
| `/en/s/otra` | `/en` | sí |
| `/es/s/otra/products?x` | `/es` | sí |
| `/s/` | `/es` | sí |
| `/s//x` | `/es` | sí |
| `/s/%ZZ` | `/es` (`decodeURIComponent` falla, compara el texto crudo) | sí |
| `/s/..` | `/es` (en la práctica, `URL` lo normaliza antes) | sí |
| `/s/mine%2F..` | `/es` | sí |
| `/ab/s/otra` | `/es` (no `/ab`) | sí |
| `/en/s/mine`, `/es/s/mine/products` | `null` | sí (se sirve la propia) |
| `/s/Mine`; `/s/mine` con subdominio `Mine` | `null` | sí |
| `/s/m%69ne/x` | `null` (se decodifica a `mine`) | sí |
| `/EN/s/x`, `/S/otra` | `null` | no: se reescribe a `/es/s/mine/EN/s/x`, un 404 dentro de la tienda propia. No sirve otra tienda |
| `/s`, `/en/s` | `null` | no: 404 dentro de la tienda propia |
| `/`, `/es`, `/en`, `/en/login` | `null` | no |

### Host

- **Puerto.** `extractSubdomain` lo quita (`extractSubdomain.ts:43`), y `clone()` conserva host y puerto en la redirección.
- **Subdominio con mayúsculas.** Se compara en minúsculas.
- **`www`.** En producción `extractSubdomain` lo descarta. En desarrollo, `www.localhost` da `www`; ver el hallazgo 3.

### Seguridad

- **Open redirect: imposible.**
  - El destino es siempre `/${locale}`, con `locale` que sale de `routing.locales` o de `routing.defaultLocale`.
  - Se arma sobre un `clone()` del mismo pedido, así que no cambia host ni protocolo, y la query queda vacía.
  - Nada que venga del pedido llega al destino.
- **Caché.** La respuesta es 307 (temporal), así que el navegador no la cachea.
- **Prefetch de RSC.** Un prefetch hacia `/s/<otra>` recibe la misma redirección, sin `_rsc`, porque `url.search = ''`.

### Verificación de comandos

- `bunx tsc --noEmit`: 0 errores.
- `bunx eslint proxy.ts features/subdomain/utils/index.ts features/subdomain/utils/getForeignStoreRedirectPath.ts`: sin errores.
- `bun test __tests__/proxy/proxy.test.ts __tests__/features/auth/store-session/proxy-matcher.test.ts`: 30 pasan y 0 fallan. Los tests existentes siguen en verde. Los tests nuevos de la etapa los escribe `feature-tester`.

## 3. Convenciones

- Los imports usan `@/`. La función es pura y no usa APIs de Next ni Prisma. El código y los comentarios están en inglés.
- El nombre del archivo está en camelCase (`getForeignStoreRedirectPath.ts`), no en kebab-case. Es lo que pide el spec y coincide con sus hermanos de la carpeta (`extractSubdomain.ts`, `shouldExcludeFromSubdomainRouting.ts`), así que no lo cuento como hallazgo.

## 4. Hallazgos

1. **Menor.** `features/subdomain/utils/getForeignStoreRedirectPath.ts:46-49`.
   - **Qué pasa:** la validación del idioma repite lógica que ya existe en `toKnownLocale` (`features/auth/utils/store-session-urls.ts:24-26`, con `hasLocale` de next-intl).
   - **Por qué es menor:** el comportamiento es idéntico.
   - **Propuesta:** opcional. Se puede reemplazar por `toKnownLocale(rawLocale)`, aunque sumaría una dependencia de `subdomain` hacia `auth/utils`. También vale dejarlo así. No hace falta otra vuelta.
2. **Menor, previo a esta etapa.** `proxy.ts:174` (matcher).
   - **Qué pasa:** el matcher excluye del proxy las rutas que terminan en `.svg|.png|.jpg|.jpeg|.gif|.webp`. En teoría, `/<locale>/s/<otra>/products/<slug>.png` no pasaría por el chequeo.
   - **Por qué no es un problema hoy:** solo serviría otra tienda si existiera un producto cuyo slug terminara en esa extensión.
   - **Propuesta:** sin acción. Se anota como deuda por si algún día los slugs admiten puntos.
3. **Menor, previo a esta etapa y solo en desarrollo.** `features/subdomain/utils/extractSubdomain.ts:89-94`.
   - **Qué pasa:** `www.localhost` devuelve `www` como subdominio, porque `BASE_DOMAINS` no incluye `www` y la rama de localhost no mira `WWW_SUBDOMAIN`.
   - **Efecto con esta etapa:** en desarrollo, `www.localhost:3000/es/s/test` redirige a `/es`, que se reescribe a la tienda `www`. En producción no pasa, porque la rama del dominio raíz descarta `www`.
   - **Propuesta:** sin acción en esta etapa.

## 5. Documentación

- `tasks.md`: verifiqué las casillas de la etapa 2, todas correctas, y dejé el estado en `en tests`.
- `spec.md`: sin cambios, porque no hay desvíos.
- `agent-os/refactor-log.md`: no aplica, porque la etapa no tiene interfaz.
- `agent-os/audits/*.md` y `docs/*.md`: lo busqué con `Grep` y ninguna nota cita este caso ("otra tienda" desde el host de una tienda), así que no hay nada que actualizar.
