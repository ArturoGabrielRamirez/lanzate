# Etapa 3, revisión de código 2

Fecha: 2026-11-28. Rama: `feature/store-continue-screen` (sin commitear). Esta vuelta revisa solo las correcciones pedidas en `stage-3-code-review-1.md` y lo que pudieron romper.

Archivos revisados: `app/[locale]/(public)/store-session/continue/page.tsx`, `features/auth/components/store-continue-actions.tsx`, `features/auth/utils/store-session-urls.ts`, `features/auth/services/issue-store-session.service.ts` y `features/auth/services/get-store-continue-view.service.ts`. Para comparar se leyeron `app/[locale]/(public)/login/page.tsx`, `AuthCard`, `Reveal` y el `react-dom` que trae Next (`node_modules/next/dist/compiled/react-dom`).

Verificación:
- `bunx tsc --noEmit`: 0 errores en todo el repo.
- `bunx eslint` sobre los 5 archivos: limpio.
- `bun run test store-session`: 21 archivos y 675 tests en verde. Ninguno toca la base.

## Resultado: LISTO

No hay bloqueantes ni importantes. Las cuatro correcciones están bien hechas y no agregan problemas. El menor 5 (el test de guardas) sigue pendiente y le toca a `feature-tester`.

## Correcciones

**(1) Marco del login (era el importante).** Corregido. La página ahora repite la estructura del login:
- `div.w-full.self-stretch` > `MotionScope` > `BlueprintFrame`, con la misma `tag` y el mismo `rev`.
- Dentro, `SectionShell id="access"` con el eyebrow `01 / {nav.access}` y `last`, después `Reveal` y por último `AuthCard`.
- La tarjeta lleva las mismas clases que la del login (`rounded-none border border-border bg-card shadow-none`).
- `nav.access` existe en es («Acceso») y en en ("Access"), y es la misma clave que usa el login.
- `AuthCard` sin `heading` ni `description` no dibuja encabezado. El título lo pone el banner (`StoreLoginContextBanner` con `label`), así que no queda un título repetido.
- La metadata no cambió: `pageTitle`, `referrer: no-referrer` y `robots` noindex/nofollow.
- La ruta no cambió y `proxy.ts` no se tocó, así que sigue valiendo el punto 8 de la revisión 1.
- `Reveal` es un componente de cliente que solo anima la opacidad y la posición. El `<a>` y `StoreContinueActions` siguen funcionando dentro de él, igual que el formulario del login.

**(2) `text-warning-text`.** Corregido en `store-continue-actions.tsx:43`.

**(3) `buildRootAuthPageUrl`.** Corregido y seguro.
- La función (`store-session-urls.ts:80-82`) arma `${getStoreSessionAppOrigin()}/${locale}/${page}?redirect=${encodeURIComponent(redirect)}`.
- **La salida es idéntica a la de antes.** Antes, `issue` codificaba `thisAddress` una vez, al crearla, y la interpolaba. Ahora `thisAddress` es la dirección cruda y se codifica una sola vez dentro del constructor. No hay doble codificación.
- `thisAddress` no tenía otros usos que dependieran de la versión codificada: con Grep, sus únicos usos son las líneas 86, 98 y 125.
- `thisAddress` (línea 86) sigue saliendo de `buildStoreSessionIssueUrl` **sin `choose`**. Así llega a los tres destinos: login, registro (`page`, que el esquema limita a `login`/`signup`) y `accept-terms`.
- La vista (`get-store-continue-view.service.ts:66`) usa el mismo constructor con `redirect: issueUrl`. `issueUrl` es `buildStoreSessionIssueUrl` con los mismos campos y sin `choose`. Para la misma consulta, «Usar otra cuenta» y `issue` sin sesión producen el mismo login, letra por letra, y los dos vuelven a `issue` sin la marca.
- El `appOrigin` local de `issue` desapareció y no quedó ningún uso suelto.

**(4) `autoFocus` en «Continuar como».** Funciona en el camino real, con una salvedad que dejé anotada en `spec.md`:
- El servidor de React escribe el atributo `autofocus` en el HTML (`pushBooleanAttribute`), y el navegador enfoca el `<a>` (con `href`) al cargar.
- La pantalla siempre se abre con una navegación completa: la redirección de `issue`, que viene de `start` en la tienda.
- En el cliente, React solo enfoca `button`, `input`, `select` y `textarea` (`commitMount`). Una navegación del lado del cliente a esta página no pondría el foco. Hoy ninguna lleva acá, así que no es un hallazgo.

## Hallazgos

Ninguno nuevo.

Sigue pendiente de la revisión 1 el **menor 5**: `route-guards-store-continue.test.ts` no existe y la tarea está desmarcada para `feature-tester`. También quedan para `feature-tester` los casos que pidió la revisión 1: `clearLogoutMark` en `start` sin secreto, el borrado en la respuesta de la ruta y los dos fallos de `getUser` en la vista. Conviene sumar:
- un test de `buildRootAuthPageUrl` que compruebe que el `redirect` se decodifica una sola vez a la dirección de `issue` sin `choose`;
- un test que compruebe que el `loginUrl` de la vista es igual a la `location` de `issue` sin sesión para la misma consulta.

## Documentación actualizada

- `tasks.md`: estado de la etapa 3 en `en tests`, con el resultado de esta revisión.
- `spec.md`: encabezado de estado y dos líneas en «Lo que cambió al implementar»: el armado común del login y cómo funciona el foco inicial.
- `agent-os/refactor-log.md`: en la fila de la pantalla, el pendiente del marco pasa a corregido.
