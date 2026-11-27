# Sesión de las tiendas (traspaso de sesión): requisitos

Estado: **requisitos de producto cerrados** (2026-11-26). Falta el diseño técnico (`spec.md`) y el plan por etapas (`tasks.md`). Responsable: Arturo. Revisión de seguridad pendiente con Horacio antes de mergear (toca la autenticación).

Convención:
- ✅ **Decidido**: lo respondió Arturo.
- 💡 **Propuesta**: sugerencia de Claude, a confirmar en la revisión del plan.
- ❓ **Abierto**: falta una respuesta.

Vocabulario:
- **Raíz**: `lanzate.app` (el panel, el login, el perfil).
- **Tienda**: el sitio público de una tienda, en su subdominio (`{subdomain}.lanzate.app`). En desarrollo, `{subdomain}.localhost:3000`.
- **Modo ruta**: la tienda vista dentro del mismo sitio que la raíz (`/es/s/{subdomain}`, por ejemplo `localhost:3000/es/s/test`).
- **Traspaso**: el paso que le da a una tienda una sesión propia después de que la persona inició sesión en la raíz.

---

## 1. El problema y cómo se verificó

✅ Un comprador con cuenta que entra a una tienda por su subdominio **se comporta como invitado**. Se verificó el 2026-11-26 en producción con Chrome: logueado en `lanzate.app/es/dashboard`, en `test.lanzate.app/es/s/test` el encabezado muestra "Iniciar sesión" y no el menú de cuenta ni "Mis pedidos".

Consecuencias reales:
- no ve su avatar ni "Mis pedidos";
- el checkout no le precarga nombre y email;
- se usa la acción de compra de **invitado**, así que el pedido no queda asociado a su cuenta;
- al tocar el avatar (enlace al login de la raíz) un usuario ya logueado cae en el panel y **pierde la vuelta a la tienda**: `proxy.ts` redirige a `/dashboard` y descarta `?redirect=`.

Causa: las cookies de sesión de Supabase se crean **sin dominio**, o sea atadas a un solo sitio (la de `lanzate.app` no existe para `test.lanzate.app`). El comentario de `features/storefront/utils/storefront-auth-url.ts` dice que "la sesión se comparte entre el dominio raíz y las tiendas": no es cierto.

En el **modo ruta** (`localhost:3000/es/s/test`) anda, porque es el mismo sitio que la raíz. No hay ninguna regresión reciente: se revisó el historial.

## 2. Estado del código antes de empezar (verificado el 2026-11-26)

| Tema | Qué hay hoy | Archivo |
|---|---|---|
| Clientes de Supabase que crean cookies | Tres, ninguno con `cookieOptions` ni dominio | `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/proxy.ts` |
| Cliente de solo lectura | `createProxySupabaseClient` | `features/auth/utils/supabaseProxy.ts` |
| Cliente de servicio | `SUPABASE_SERVICE_ROLE_KEY`, solo servidor | `lib/supabase/admin.ts` |
| Enlace de la tienda al login | Arma `{raíz}/{locale}/login?redirect={dirección de la tienda}` (o relativo en modo ruta) | `features/storefront/utils/storefront-auth-url.ts` |
| Vuelta permitida | Un camino del sitio o una dirección https del dominio raíz o de **cualquier subdominio**; http solo en desarrollo | `features/auth/utils/resolve-auth-redirect.ts` |
| Usuario logueado abre `/login` | Redirige a `/dashboard` y **descarta** `?redirect=` | `proxy.ts` (líneas 74 a 84) |
| Rutas `/auth/*` en el subdominio | `shouldExcludeFromSubdomainRouting` ya las deja pasar sin reescribir | `features/subdomain/utils/shouldExcludeFromSubdomainRouting.ts` |
| Filtro del proxy | Excluye `auth/callback` y `auth/confirm` del manejo de idioma; una ruta `/auth/...` nueva sin excluir se desvía a `/{locale}/auth/...` | `proxy.ts` (`config.matcher`) |
| Rutas de ejemplo | `/auth/callback` (OAuth) y `/auth/confirm` (restablecer contraseña) | `app/auth/callback/route.ts`, `app/auth/confirm/route.ts` |
| Quién lee la sesión en la tienda | El encabezado (`supabase.auth.getUser()`), el checkout (acción con sesión o de invitado), "Mis pedidos" | `features/storefront/components/storefront-header.tsx` y otros |
| Login y registro | Acciones de email, Google y Facebook, todas con `redirect` validado | `features/auth/actions/` |
| Dominio raíz | `NEXT_PUBLIC_ROOT_DOMAIN` (por defecto `lanzate.app`) | `features/subdomain/constants/domains.ts` |

## 3. Decisiones

- ✅ **Opción B: cada tienda tiene su propia sesión.** Después de iniciar sesión en la raíz, un traspaso le da a la tienda su cookie. Se **descarta** (por ahora) compartir la cookie con dominio `.lanzate.app` (opción A). Razones: cada tienda es su propio sitio con su subdominio y su contenido; B las aísla; sirve para dominios propios en el futuro; se puede **probar en local** con `test.localhost:3000`; y los usuarios actuales **no tienen que volver a iniciar sesión**.
- ✅ **El traspaso pasa solo cuando la persona toca "Iniciar sesión" en la tienda** (o hace el login con vuelta a una tienda). No es automático al visitar: obligaría a redirigir a todos los visitantes anónimos.
- ✅ **Cierre de sesión (decisión actualizada el 2026-11-26, reemplaza la anterior de "cada sitio la suya"):**
  - **Cerrar en una tienda cierra solo esa tienda** (alcance `local`); la raíz y las demás tiendas no se tocan.
  - **Cerrar en la raíz (`lanzate.app`, el panel) cierra todo:** usa el cierre **global** de Supabase, que revoca todas las sesiones de esa cuenta, las de las tiendas y las de los otros dispositivos. Es lo que hace hoy el panel, así que **el panel no cambia su comportamiento**. Razón: cubre las computadoras compartidas (alguien cierra en el panel y las tiendas visitadas no quedan abiertas con su cuenta).
  - Los cierres por borrado de cuenta siguen siendo globales.
  - *Implementado (etapa 3, 2026-11-27):* `handleStoreLogoutAction` (`signOut({ scope: 'local' })`) la usan los dos menús de la tienda; `handleLogoutAction` (global, sin cambios) sigue en el panel.
  - Una tienda puede tardar en notarlo hasta que venza su token de acceso (por defecto una hora) en lugares que no consultan al servidor de Supabase; el encabezado consulta al servidor, así que lo nota al instante.
  - 💡 Cambiar la contraseña también debería cerrar las demás sesiones (hoy `handle-change-password.action.ts` no lo hace). Es una propuesta a revisar con el plan y con Horacio; no es parte de esta etapa salvo que se decida.
- ✅ **Modo ruta no cambia:** sigue funcionando como hoy (relativo, mismo sitio).
- ✅ **Prisma queda congelado en 7.2.0** (ver `AGENTS.md`). 💡 El diseño no debería necesitar migración: el estado del traspaso va firmado, sin tabla.
- ✅ **Cada tienda recibe una sesión independiente.** No se copian los tokens de la raíz a la tienda: Supabase rota los tokens de renovación y detecta el reuso, así que dos sitios con el mismo token se invalidan entre sí.
- ✅ La solución tiene que funcionar **en local con `localhost:3000` y `test.localhost:3000`**.

## 4. Requisitos funcionales

1. **RF-1.** En una tienda por subdominio, "Iniciar sesión" (avatar, "Mis pedidos", el aviso del checkout y el banner del seguimiento) lleva al login de la raíz y, al terminar, **vuelve a la misma página de la tienda con la sesión abierta**: avatar, "Mis pedidos" y checkout precargado.
2. **RF-2.** Si la persona **ya está logueada en la raíz**, tocar "Iniciar sesión" en la tienda la devuelve a la tienda con la sesión abierta, sin pasar por el panel ni pedir la contraseña de nuevo. (Hoy cae en `/dashboard`.)
3. **RF-3.** Funciona con los tres tipos de login: email y contraseña, Google y Facebook.
4. **RF-4.** Un pedido hecho en la tienda con la sesión traspasada queda **asociado a la cuenta** (acción de compra con sesión), no como invitado.
5. **RF-5.** "Cerrar sesión" en la **tienda** cierra solo la sesión de esa tienda (local) y deja a la persona como invitada ahí. "Cerrar sesión" en la **raíz** cierra todas las sesiones de la cuenta (global), incluidas las de las tiendas, como hoy.
6. **RF-6.** Si el traspaso falla (código vencido, ya usado, tienda inexistente, firma inválida), la persona vuelve a la tienda **sin sesión y con un aviso claro**, nunca con una sesión equivocada ni en una página de error en blanco.
7. **RF-7.** El modo ruta y los flujos actuales de la raíz (login, registro, restablecer contraseña, aceptar términos) no cambian.
   - *Nota (medido el 2026-11-27, prueba P-E de `spec.md` §10.1):* un traspaso a una tienda **invalida un enlace de restablecer contraseña pendiente** de esa cuenta (Supabase deja un solo enlace vivo por persona). Quien pidió "Olvidé mi contraseña" y, antes de abrir el mail, inicia sesión en una tienda, tiene que pedir otro enlace. Impacto bajo; queda para que Horacio lo revise (`spec.md` §11).

## 5. Requisitos de seguridad

💡 Para la revisión del plan:
1. El traspaso **solo entrega sesión a una tienda que existe** y al host exacto de ese subdominio. Aceptar "cualquier subdominio del dominio raíz" (como hace hoy `resolveAuthRedirect`) no alcanza.
2. El código de traspaso va **firmado**, **vence en unos 60 segundos**, está **atado al host de destino** y a un valor `state` guardado en la tienda antes de salir (para que no sirva en otro navegador).
3. **No viajan tokens de sesión por la URL.** La sesión de la tienda se crea en el servidor.
4. Un código **no se puede reusar** (o el reuso está acotado a una ventana corta y justificada en el plan).
5. El secreto de firma es una variable de entorno nueva (`AUTH_HANDOFF_SECRET`); nunca se expone al navegador ni se escribe en logs.
6. La vuelta (`next`) es un **camino del mismo host**, validado: sin redirecciones abiertas.
7. Falla segura: ante cualquier duda, sin sesión.
8. Limitar la frecuencia del paso de la tienda (reusar la protección de bots y los límites que ya hay si aplica).

## 6. Fuera de alcance

- Cookie compartida con dominio (opción A).
- Traspaso automático al visitar una tienda.
- "Cerrar sesión en todos los dispositivos" (ver sección 3).
- Dominios propios por tienda (el diseño no debe impedirlos, pero no se implementan).
- Cambios en el panel (raíz) más allá de lo necesario: el cierre de sesión del panel **no cambia**. Tampoco la lógica de permisos.
- Mail o notificaciones.

## 7. Pruebas a mano (se completan con el plan)

**En local** (`bun dev`, con la tienda `test`):
1. Sin sesión: abrir `http://test.localhost:3000/es/s/test`, tocar el avatar, iniciar sesión → vuelve a la tienda con el menú de cuenta.
2. Con sesión en `localhost:3000`: abrir la tienda por `test.localhost:3000` (aparece como invitado), tocar el avatar → vuelve **sin pedir contraseña** y con el menú.
3. Hacer una compra y ver que queda en "Mis pedidos" de la cuenta.
4. "Cerrar sesión" en la tienda: queda invitada; `localhost:3000/es/dashboard` sigue abierto.
4b. Con la tienda y el panel abiertos con sesión, "Cerrar sesión" en el panel: al recargar la tienda aparece como invitada.
5. Repetir con Google y Facebook.
6. Casos de falla: abrir dos veces el mismo enlace de traspaso, uno vencido y uno con el host cambiado.

**En producción**, cuando esté en `main` y con `AUTH_HANDOFF_SECRET` cargado en Vercel: repetir 1, 2, 3 y 4 con `lanzate.app` y `test.lanzate.app`.

## 8. Zonas compartidas con Horacio

Toca autenticación y variables de entorno, que no son POS ni tienda pública (sección 2 de `agent-os/audits/launch-roadmap-2026-11.md`): `proxy.ts`, `features/auth/`, `lib/supabase/` y la variable `AUTH_HANDOFF_SECRET` en Vercel. **Avisar a Horacio antes de mergear** y que revise el plan. Toca además la tienda pública (`features/storefront`, `app/[locale]/s/`), que esta etapa **sí** autoriza explícitamente.

## 9. Abiertos

No quedan preguntas de producto. Estas son **preguntas de diseño que resuelve el plan** (`spec.md`), con su revisión; no necesitan respuesta del usuario ahora:

- Cómo crear la sesión independiente de la tienda con Supabase (por ejemplo, generar un enlace de acceso con la clave de servicio y canjearlo en el servidor) y qué límites de frecuencia tiene.
- Cómo garantizar el uso único del código sin tabla nueva (por ejemplo, atándolo a un `state` en una cookie de la tienda).
- Cómo pasa el login con Google y Facebook por el traspaso (el `redirect` ya viaja por esos flujos).
- Qué hacer con el idioma en las rutas `/auth/...` (que no llevan prefijo de idioma).
- Si hace falta ajustar la duración de la sesión de las tiendas.
