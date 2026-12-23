# El login vuelve a donde estabas, y una tienda no sirve a otra: requisitos

Rama: `fix/login-redirect-param` (desde `dev` v0.112.1). Salió de la prueba manual de `../2026-11-28-password-change-sessions/reviews/stage-1-manual-1.md` (hallazgos 1, 2 y 4). Decisiones de Arturo del 2026-11-29 (✅).

## 1. Qué hay hoy (verificado en el código)
- `proxy.ts:102-108`: sin sesión en una ruta protegida redirige a `/<locale>/login?callbackUrl=<pathname>`. `request.nextUrl.clone()` conserva los parámetros de la dirección original.
- `app/[locale]/(public)/login/page.tsx:34`: el login solo lee `redirect` (y lo valida con `safeAuthRedirectValue` / `resolveAuthRedirect`, que acepta rutas del sitio y direcciones de la app o sus subdominios). **Nadie lee `callbackUrl`**: la única mención en el código es la línea que lo escribe. Por eso, después de iniciar sesión siempre se cae en `/dashboard`.
- `LoginForm.tsx:65-67`: con `redirect` de tipo ruta usa esa ruta; de tipo dirección completa, `window.location.assign`; sin `redirect`, `/dashboard`.
- `features/subdomain/utils/shouldExcludeFromSubdomainRouting.ts:23-24` excluye del reescrito del proxy las rutas `/s/*` y `/xx/s/*`. En un host de tienda, `lo-de-mauri.localhost:3000/en/s/test` no se reescribe y sirve la tienda `test` (visto en la prueba manual). El menú de cuenta de la tienda hace `router.push('/s/<su tienda>')`, así que `/s/<la propia>` en su host tiene que seguir funcionando.

## 2. Problemas
1. Quien llega a una ruta protegida sin sesión inicia sesión y no vuelve a donde estaba (cae en `/dashboard`).
2. Un host de tienda sirve el contenido de otra tienda con la ruta `/s/<otra>`. Como cada subdominio tiene su propia sesión, se mezcla la sesión de una tienda con el contenido de otra.
3. **El control de cuenta de quien no inició sesión no se parece al de quien sí** (verificado en el navegador el 2026-11-29, mismo resultado en `test.localhost:3000/es` y en `localhost:3000/es/s/test`; el código es uno solo, `storefront-header.tsx:158-193`):
   - Con sesión, en pantalla ancha (≥ 1024 px): botón redondo con el avatar o la inicial y un menú desplegable (`StorefrontAccountMenu`: Mis pedidos, Perfil, Cerrar sesión). En pantalla angosta: el mismo botón redondo con un drawer (`StorefrontMobileMenu`).
   - Sin sesión, en pantalla angosta: el botón redondo naranja con el drawer (Inicio, Productos, Iniciar sesión). Funciona bien.
   - Sin sesión, en pantalla ancha: un icono suelto (`ghost`, sin círculo) que lleva directo al login, sin menú. **Es el caso a arreglar**: se ve y se comporta distinto al de cuenta.

## 3. Decisiones
- ✅ **Alcance:** el redirect (`callbackUrl` → `redirect`), el bloqueo de `/s/<otra tienda>` en el host de una tienda y el control de invitada en pantalla ancha, en esta rama. Los dos primeros tocan `proxy.ts` y comparten tests de rutas.
- ✅ **Otra tienda:** si alguien llega a `/s/<otra>` por error en el host de una tienda, se lo **redirige a la tienda propia** (no un 404): no hay que hacer imposible el acceso a quien entra por error.
- ✅ **Invitada:** el control de quien no inició sesión debe verse y comportarse como el de cuenta (botón redondo y menú desplegable en pantalla ancha, como hoy el drawer en pantalla angosta), no ser un icono suelto que va directo al login. No hace falta tocar anchos ni breakpoints.
- Fuera de esta rama: el mensaje de «contraseña igual a la actual» (toca acciones y mensajes de auth, no el proxy).

## 4. Requisitos
1. `proxy.ts` redirige a `/<locale>/login?redirect=<ruta>` (no `callbackUrl`), con la ruta pedida **sin** arrastrar los otros parámetros de la dirección original salvo los que haga falta conservar (a definir en el plan; hoy `clone()` los arrastra).
2. Tras iniciar sesión (correo, Google y Facebook) se vuelve a la ruta pedida, con el idioma correcto y sin duplicar el prefijo (`/es/es/...`). Se prueba con el valor real que escribe el proxy (`pathname` con locale).
3. La ruta tiene que pasar por `resolveAuthRedirect`: nunca otro sitio.
4. En un host de tienda (subdominio detectado), `/s/<otra>` y `/xx/s/<otra>` **redirigen** a la tienda propia (misma ruta de idioma, la raíz de la tienda propia; sin servir la otra tienda). `/s/<la propia>` y `/xx/s/<la propia>` siguen andando (el menú de cuenta hace `router.push('/s/<su tienda>')`). Cuidar que la redirección no genere bucles.
5. En el host raíz (sin subdominio) `/s/<tienda>` sigue andando como «modo ruta».
6. El control de cuenta de invitada, en pantalla ancha, es un botón redondo con el icono de usuario y un menú desplegable con «Iniciar sesión» (como el drawer de pantalla angosta, que además tiene Inicio y Productos; el plan decide las opciones exactas para que sea coherente con el menú de cuenta). Usa solo componentes `Storefront*` (`features/storefront/components/ui/`), sin elementos nativos ni globales del admin. «Iniciar sesión» sigue usando `StorefrontAuthLink` (traspaso de sesión, `redirect` correcto).
7. Sin migraciones ni variables de entorno nuevas; sin tocar el traspaso de sesión ni `lib/supabase/*`.

## 5. Preguntas abiertas
Ninguna.

## 6. Fuera de alcance
- Mensaje de contraseña igual a la actual (perfil y «olvidé mi contraseña»).
- Rediseño de la tienda más allá del control de invitada.
