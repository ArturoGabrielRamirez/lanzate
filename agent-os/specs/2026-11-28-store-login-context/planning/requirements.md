# Login con info de la tienda y elegir cuenta (S1): requisitos

Rama: `feature/store-login-context`. Decisiones de Arturo del 2026-11-28 (✅). Sale de la prueba manual de la etapa 3 del traspaso de sesión (`../2026-11-26-store-session-handoff/`) y de `agent-os/branch-plan.md` (S1).

## 1. Qué hay hoy (verificado en el código)

- Quien toca "Iniciar sesión" en una tienda pasa por `/auth/store-session/start` (tienda) y `/auth/store-session/issue` (raíz).
- **`issue` sin sesión de la raíz:** manda a `{raíz}/{locale}/login?redirect={dirección de issue}` (`issue-store-session.service.ts:100`). La dirección de `issue` lleva el host de la tienda (`host=`).
- **`issue` con sesión de la raíz:** emite el código y vuelve a la tienda **sin preguntar** con la cuenta de la raíz (paso 6 al 12). Pasa aunque la persona haya cerrado sesión en la tienda a propósito (`handleStoreLogoutAction`, local).
- `start` con la tienda ya logueada va directo a `next` (paso 6 de `start-store-session.service.ts`).
- La página de login (`app/[locale]/(public)/login/page.tsx`) no sabe de qué tienda viene la persona: muestra siempre el mismo panel de Lanzate. Lo único que recibe es `?redirect=`, que valida `safeAuthRedirectValue` (misma regla que usa todo el inicio de sesión).
- La tienda tiene `name`, `subdomain` y `logoUrl` (`logoCrop`) en la base. `findStoreBySubdomainData` y la regla `isStorefrontPublic` ya existen.

## 2. Problemas que se quieren resolver

1. **Contexto:** quien llega al login desde una tienda no ve de qué tienda viene. Parece que se está entrando a Lanzate, no a "Lo de Mauri".
2. **Elegir cuenta (S1):** con la raíz logueada no hay forma de entrar a una tienda con otra cuenta (por ejemplo un dueño que quiere comprar como cliente, o una computadora compartida) sin cerrar también el panel.

## 3. Propuesta de alcance

- **Login con info de la tienda:** cuando el `redirect` del login es una dirección de `issue` válida de una tienda **pública**, el login (y el registro, que recibe el mismo `redirect`) muestra el logo y el nombre de la tienda: «Iniciás sesión para {tienda}». Se obtiene del `host` del `redirect` ya validado, nunca de un parámetro suelto, y solo para tiendas visibles (`isStorefrontPublic`). Si algo falla, se ve el login de hoy.
- **Pantalla "Continuar como…" (S1):** con la raíz logueada, antes de emitir el código, `issue` muestra una pantalla en la raíz con la tienda y la cuenta (nombre y mail): «Continuar como X» (sigue el traspaso de hoy) y «Usar otra cuenta». Sin ninguna acción, no se emite código.
- Todo sigue el diseño de seguridad del traspaso: el código no cambia, `no-store`, sin 400/500 y salidas seguras.

## 4. Decisiones (antes preguntas abiertas)

- ✅ **P1. ¿Cuándo se muestra "Continuar como…"?** Decidido: (b), solo tras cerrar sesión en esa tienda a propósito. (a) Siempre que alguien con la raíz logueada toca "Iniciar sesión" en una tienda sin sesión. (b) Solo si cerró sesión en esa tienda a propósito (una marca en la tienda que deja `handleStoreLogoutAction`). Recomendación: (b). Evita un clic extra a quien tiene una sola cuenta y resuelve justo el caso que notaste.
- ✅ **P2. ¿Qué hace "Usar otra cuenta"?** Decidido: (a), cierra la sesión de la raíz y va al login, con aviso. (a) Cierra la sesión de la raíz y va al login: simple, pero cierra también el panel de esa persona en ese navegador (se le avisa antes). (b) Login solo para la tienda, sin tocar la raíz: la persona iniciaría sesión en el propio subdominio. Es bastante más trabajo y cambia el diseño del traspaso. Recomendación: (a), con aviso claro.
- ✅ **P3. ¿Qué se muestra de la tienda?** Decidido: logo y nombre, sin color. Logo y nombre; ¿también el color de la tienda? Recomendación: solo logo y nombre, para no pelear con la estética del login de Lanzate.
- ✅ **P4. ¿En qué pantallas?** Decidido: login, registro y "Continuar como…"; términos solo si sale sin costo. Login, registro y la nueva pantalla "Continuar como…". ¿También en "aceptar términos" (`accept-terms`), que ya forma parte del camino? Recomendación: las tres primeras, y términos solo si sale sin costo.

## 5. Fuera de alcance

- Conexión automática sin clic (S2): es un spike de medición aparte.
- Etapa 4 (cambiar la contraseña cierra las otras sesiones): espera la medición del paso 6.
- Cambiar el diseño del código sellado, las rutas `start/issue/complete` o el cierre de sesión del panel.
