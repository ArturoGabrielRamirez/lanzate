# Etapa 5, prueba manual, vuelta 1

Estado: **pendiente** (Horacio la hace después del commit de las vueltas de revisión y tests). Marcar cada paso con `[x]` y anotar abajo lo que falle, tal cual se vio. Si algo falla, lo anotado va como informe al implementador (`reviews/stage-5-manual-1.md`, sección "Resultados").

## Preparación

- Correr con `bun run build && bun start`. En `bun dev` el service worker se desregistra y casi nada de esto se puede probar.
- Chrome con DevTools → Application. Mirar siempre estas cuatro cosas:
  - **IndexedDB:** `lanzate_offline` y `lanzate_pos`.
  - **Cache Storage:** `lanzate-docs-v1`.
  - **Cookies:** `sb-*-auth-token*`.
  - **Local Storage:** claves `pos:*` y `sb-*`.
- Cuentas necesarias:
  - **Dueño A**, con una tienda y caja.
  - **Cuenta B**, distinta.
  - **Empleado E** de la tienda de A, con `can_create_orders`.
  - Una **cuenta desechable** para el paso 7.
- **Fabricar una venta pendiente:**
  1. Entrar como A.
  2. Esperar a que termine la precarga (`lanzate_offline` creada y `lanzate-docs-v1` con páginas).
  3. Poner Network → Offline.
  4. Cobrar una venta en `/es/new-sale`. Queda en `lanzate_pos`.
  5. No volver a la red todavía.
- **Nunca correr `bun run test` sin lista de archivos ni los `*.integration.test.ts`** mientras se prueba (escriben en la base real). El script ya los excluye, pero no hace falta correr tests para esta prueba.

## Pasos

### 1. Con pendientes y con red (diálogo con la cantidad)
- [ ] Dueño A con 1 o 2 ventas pendientes y red. Para tenerlas con red: cortar la red antes de cobrar y volverla justo antes de cerrar sesión, pero antes de que el panel las suba.
- [ ] Menú del avatar → "Cerrar Sesión". Se ve: "Hay cambios pendientes — Hay N operaciones pendientes en este dispositivo. La cola se conservará al cerrar sesión", con "Cerrar sesión igual" y "Cancelar".
- [ ] "Cancelar": el diálogo se cierra y seguís logueado. Cookies `sb-*` siguen, IndexedDB sin cambios.
- [ ] Otra vez "Cerrar sesión" → "Cerrar sesión igual":
  - [ ] Te lleva al inicio público.
  - [ ] IndexedDB: `lanzate_offline` **no existe**, `lanzate_pos` **conserva** las ventas.
  - [ ] Cache Storage: `lanzate-docs-v1` vacío o inexistente.
  - [ ] Local Storage: ninguna clave `pos:*`.
  - [ ] Cookies: sin `sb-*-auth-token*`.
- [ ] Repetir desde el botón de logout del dashboard (`LogoutButton`) y desde la pantalla "Continuar como…" con "Usar otra cuenta": mismo diálogo y mismo resultado (esta última termina en el login).

### 2. Sin red y con pendientes (el diálogo también aparece)
- [ ] Con ventas pendientes y Network → Offline, cerrar sesión.
- [ ] Antes del cierre local aparece el diálogo con la cantidad.
- [ ] "Cancelar": no pasa nada.
- [ ] "Cerrar sesión igual":
  - [ ] La página se recarga completa y queda una pantalla pública o la de "sin conexión".
  - [ ] Cookies y Local Storage sin `sb-*-auth-token*` (incluidos `.0`, `.1` y `-code-verifier`).
  - [ ] IndexedDB: `lanzate_pos` conserva las ventas, `lanzate_offline` no existe.
  - [ ] Sin claves `pos:*`.
- [ ] Volver a la red y recargar: pide iniciar sesión.

### 3. Conteo desconocido (difícil de provocar; saltear si no sale)
- [ ] Forzar un bloqueo de `lanzate_pos` (Application → IndexedDB → clic derecho → "Delete database" mientras otra pestaña la tiene abierta).
- [ ] Al cerrar sesión debe aparecer "No pudimos revisar tus cambios pendientes — Si hay operaciones sin subir… se conservarán". Confirmar conserva la cola.
- Está cubierto por tests; si no se logra provocar, anotar "salteado".

### 4. Sin pendientes (sin diálogo)
- [ ] Dueño A con la cola vacía (subir o descartar todo), con red. Cerrar sesión: no aparece ningún aviso y cierra directo.
- [ ] IndexedDB: `lanzate_offline` y `lanzate_pos` sin datos. Sin `pos:*` ni cookies `sb-*`.
- [ ] Repetir sin red y sin pendientes: cierra local, sin diálogo, con recarga completa.

### 5. Reconteo antes de borrar (protege la cola; saltear si no se pueden coordinar los tiempos)
- [ ] Dos pestañas de A con el POS abierto.
- [ ] Pestaña 1: cola vacía y con red; poner Network → "Slow 3G" justo antes de hacer clic en "Cerrar Sesión".
- [ ] Mientras la acción de cierre está en vuelo, en la pestaña 2 cortar la red y cobrar una venta (queda encolada).
- [ ] Esperado: tras cerrar sesión, `lanzate_pos` **conserva** esa venta. Si se borró, es un error del código.

### 6. Otra cuenta en el mismo aparato
- [ ] Con la venta de A conservada (paso 1 o 2), entrar como B.
- [ ] La venta de A no se ve en ninguna lista; el panel dice que hay una venta de otro usuario esperando y no se sube.
- [ ] IndexedDB: `lanzate_offline` ahora es de B, sin datos de A.
- [ ] Volver a entrar como A: la venta sube sola y aparece en "Últimas ventas".
- [ ] **Cambio de usuario sin pasar por el cierre:** dejar vencer la sesión de A (o borrar a mano las cookies `sb-*`) y entrar como B. `lanzate-docs-v1` se vacía y `lanzate_offline` se rehace para B; lo de A no se ve.

### 7. Eliminar cuenta (cuenta desechable)
- [ ] Perfil → Zona de peligro → eliminar. Esperar a que el sistema la anonimice, o pasar por `/account-removed` si ya está anonimizada.
- [ ] Se borra todo, **también la cola**: sin `lanzate_offline` ni `lanzate_pos`.
- [ ] Local Storage y Session Storage vacíos.
- [ ] A los ~3 s redirige a `/login?message=account_deleted`.

### 8. Wifi sin salida (tope de 5 s del cierre)
- [ ] Sesión de A, cola vacía o con pendientes (si hay, confirmar el diálogo primero).
- [ ] Simular wifi sin salida: wifi conectada pero sin internet, o en Network bloquear las URLs `/_next/*` y las acciones (`navigator.onLine` sigue en `true`).
- [ ] Cerrar sesión: el botón no queda girando para siempre. A los ~5 s hace el cierre local manual (borra cookies `sb-*`, claves de Local Storage y datos) y recarga completa.
- [ ] Con pendientes, `lanzate_pos` conserva la cola.

### 9. Revalidación de permisos
- [ ] Empleado E con la app abierta en la tienda y datos guardados (catálogo en IndexedDB).
- [ ] Desde la sesión de A, quitarle `can_create_orders` a E en esa tienda.
- [ ] En el aparato de E: Network → Offline un rato, y volver a la red. El evento `online` **siempre** revalida (sin esperar 5 min).
  - [ ] Aparece el toast "Perdiste acceso a «nombre de la tienda»".
  - [ ] En IndexedDB desaparecen los datos de esa tienda (catálogo, medios, top y arranque).
  - [ ] Sin `can_create_orders`, E no ve el catálogo de esa tienda sin red.
- [ ] **Límite de 5 min:** sin cortar la red, cambiar de pestaña y volver. Dentro de 5 min desde la última respuesta del servidor solo precarga; pasados los 5 min, revalida.
- [ ] **Tope de 15 s:** con wifi sin salida (como en el paso 8), al volver el foco la revalidación no queda colgada: a los 15 s se da por no respondida, y al volver la red un `online` revalida de inmediato.
- [ ] **Sesión vencida del todo:** borrar la cookie `sb-*` desde otra pestaña (no desde el cierre) y volver a la red: aparece **una sola vez** el toast "Tu sesión venció. Volvé a iniciar sesión." No se borra nada y la cola sigue.

### 10. Dos pestañas y el borrado de IndexedDB
- [ ] Dos pestañas de A con el POS abierto. En una, cerrar sesión con la cola vacía.
- [ ] El borrado de `lanzate_offline` no queda bloqueado por la otra pestaña: se completa en pocos segundos.
- [ ] Si queda "blocked" más de 5 s, `OfflineSessionWatcher` reintenta en la próxima visita pública: abrir `/es` y verificar que la base desaparece.

## Para mirar de paso (los tests no lo cubren)

- [ ] **Visual:** el diálogo en móvil y en escritorio, sin textos cortados; el mismo diálogo en los tres caminos (menú, botón del dashboard, "Usar otra cuenta"); textos en español y en inglés.
- [ ] **Otro aparato:** cerrar sesión desde otro aparato **no** es un cierre voluntario y no borra nada del aparato que sigue abierto.

## Limitación conocida (no es una prueba que deba pasar)

- Si una tienda se pierde (paso 9), su URL guardada en `lanzate-docs-v1` **no** se borra: se ve la entrada todavía en Cache Storage tras "Perdiste acceso". Está diferido a la etapa 8 (`DELETE_DOCS`). Solo se vacía `docs` completa si cambia el dueño o se cierra sesión.

## Pendientes de proceso (no son pruebas)

- Avisar a Arturo: `AccountRemovedHandler.tsx`, `store-continue-actions.tsx`, `danger-zone-container.tsx`, `user-avatar-menu.tsx` y `logout-button.tsx` (dashboard).
- `balance-components.test.tsx` (cash-registers) tiene 3 tests fallando; no es de esta etapa y no se sabe si ya fallaban antes.

## Resultados

(Completar al probar: qué paso falló, qué se vio, captura o mensaje exacto.)
