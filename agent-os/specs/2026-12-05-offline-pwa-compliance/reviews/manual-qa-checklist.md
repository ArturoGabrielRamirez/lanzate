# Pruebas manuales de offline: guía paso a paso

Qué se prueba: que la app siga funcionando **sin internet** (vender, abrir y cerrar caja, ver las pantallas de inicio), que lo hecho sin internet **se suba solo** cuando vuelve la conexión, y que **cerrar sesión** o **perder acceso a una tienda** borre del aparato lo que corresponde.

Reúne lo que falta de la etapa 5 (`stage-5-tests-2.md`), la etapa 7 (`stage-7-tests-1.md` §7) y `DELETE_DOCS` (`stage-8-tests-1.md`), más la matriz de dispositivos de la etapa 8.

**Cómo usar esta guía:** hacé los pasos en orden. En cada paso hay tres partes: **Hacé** (qué hacer, en orden), **Tenés que ver** (qué tiene que pasar) y una casilla para tildar. Si algo no pasa como dice, anotá debajo qué viste en su lugar (con captura si podés) y seguí con el próximo paso.

---

## 0. Palabras que se usan en la guía

- **Venta pendiente** (o "en cola"): una venta que hiciste en el POS sin internet. No se perdió: queda guardada en tu aparato y se sube sola cuando vuelve la conexión.
- **Precarga**: cuando entrás con internet, la app baja y guarda en tu aparato las tiendas, los productos y las páginas de inicio para poder usarlas después sin internet. Tarda unos segundos o hasta un minuto.
- **Indicador**: el ícono de nube que está en la barra de arriba, **a la izquierda de la campanita de notificaciones**. Cambia de color y muestra un número según el estado.
- **Panel**: la ventana lateral que se abre al tocar el indicador.
- **POS**: la pantalla de nueva venta. Se abre en `http://localhost:3000/es/new-sale`. Si te pide elegir tienda y sucursal, elegí la que dice la guía.
- **Menú de usuario**: el menú que se abre tocando tu foto o iniciales arriba a la derecha. Ahí está "Cerrar sesión".
- **Aparato**: la computadora o el celular donde probás. Lo guardado "en el aparato" vive en el navegador de ese aparato.

---

## 1. Preparación (hacela una sola vez)

### 1.1 Levantar la app
1. En la terminal, dentro de la carpeta del proyecto, corré: `bun run build` y cuando termine `bun start`.
2. Abrí Chrome y entrá a `http://localhost:3000/es/login`.
3. **No uses `bun dev`**: con ese comando el modo sin internet no funciona.

### 1.2 Abrir las herramientas del navegador (DevTools)
Las vas a usar todo el tiempo.
1. Con Chrome abierto en la app, apretá **F12**. Se abre un panel (abajo o a un costado).
2. Arriba del panel hay pestañas. Vas a usar dos:
   - **Network** (Red): muestra los pedidos que hace la página. Ahí se simula "sin internet".
   - **Application** (Aplicación): muestra lo que la app guardó en el aparato.

### 1.3 Cómo apagar y prender internet (simulado)
1. En DevTools → pestaña **Network**.
2. Buscá la lista desplegable que dice **"No throttling"**. Elegí **"Offline"** para quedarte sin internet.
3. Para volver a tener internet, abrí la misma lista y elegí **"No throttling"**.
4. Mientras DevTools esté abierto, ese ajuste vale solo para esa pestaña.

### 1.4 Cómo mirar lo que la app guardó (pestaña Application)
En el panel izquierdo de **Application** vas a usar estas secciones. Si algo no aparece, tocá el ícono de **actualizar** (flecha circular) que hay arriba de esa sección.
- **IndexedDB** (se despliega con la flecha): dentro hay dos bases que importan.
  - `lanzate_pos`: acá viven las **ventas pendientes**. Tiene que seguir existiendo mientras haya pendientes.
  - `lanzate_offline`: acá vive lo **precargado** (tiendas, productos). Se borra al cerrar sesión.
- **Cache Storage** → `lanzate-docs-v1`: las **páginas guardadas** para abrir sin internet. Al hacer clic se ve la lista de direcciones guardadas.
- **Cookies** → `http://localhost:3000`: las cookies de sesión. Las de la sesión empiezan con `sb-` y terminan en `-auth-token`.
- **Local Storage** → `http://localhost:3000`: claves sueltas. Las del POS empiezan con `pos:`.

### 1.5 Cuentas de prueba
La contraseña de todas está en la memoria local del proyecto (`project_qa-offline-test-data.md`), no se guarda en el repo.

| Nombre en esta guía | Email | Qué es |
|---|---|---|
| **D** | `qa-offline-owner@yopmail.com` | Dueño de las tiendas A y B. |
| **E** | `qa-offline-empleado@yopmail.com` | Empleado de A y de B. Puede vender. **No** puede descartar ventas rechazadas. |
| **Otra** | `qa-offline-otra@yopmail.com` | Una cuenta sin tiendas. Sirve para probar el cambio de usuario. |
| **Descartable** | `qa-offline-descartable@yopmail.com` | Dueña de la tienda X. Es para probar "eliminar cuenta". |

Las tiendas: **A** = `QA Offline A` (maneja cajas, el modo es opcional), **B** = `QA Offline B`, **X** = `QA Offline X`. Cada una de A y B tiene 6 productos con stock, por ejemplo "Alfajor triple" ($900) y "Café molido 250g" ($4500).

### 1.6 Dejar todo listo para empezar
1. Entrá como **D** en `http://localhost:3000/es/login`.
2. Si aparece una pantalla de aceptar términos, aceptala.
3. Quedate en `http://localhost:3000/es/dashboard` **un minuto entero con internet** para que termine la precarga.
- [ ] Listo: entré como D y esperé el minuto.

---

## Bloque 1: vender sin internet y ver cómo se suben las ventas (cuenta D)

### Paso 1. El indicador sin pendientes
**Hacé:** con internet y sin ventas pendientes, mirá el ícono de nube arriba a la izquierda de la campanita. Pasale el mouse por encima.
**Tenés que ver:** una nube **apagada** (casi invisible), **sin ningún número**. Al pasar el mouse dice "Sin pendientes".
- [ ] OK

### Paso 2. El indicador sin internet
**Hacé:** DevTools → Network → elegí **Offline** (ver 1.3). Mirá el ícono y pasale el mouse.
**Tenés que ver:** la nube aparece **tachada y gris**. El texto dice "Sin conexión · lo que hagas se guarda y se sube solo".
- [ ] OK

### Paso 3. Vender sin internet (dos ventas)
**Hacé:**
1. Seguí en **Offline**. Abrí el POS: `http://localhost:3000/es/new-sale` y elegí la tienda **A** y su sucursal.
2. Buscá "Alfajor" y agregalo al carrito. Cobrá en **efectivo**.
3. Hacé una segunda venta igual (otro producto o el mismo) y cobrala en efectivo.
**Tenés que ver:**
- Después de la primera venta: aparece un aviso de venta guardada para subir, el carrito se limpia, y el indicador de arriba se pone **ámbar (naranja) con el número 1**. En el POS también hay una barra ámbar de ventas sin subir que dice 1.
- Después de la segunda: el indicador dice **2**.
- Pasale el mouse al indicador: dice "2 pendientes de subir".
- [ ] OK

### Paso 4. Las ventas pendientes se ven desde cualquier pantalla
Lo que se prueba acá: que las 2 ventas pendientes **no desaparecen** cuando salís del POS, y que podés verlas en una ventana lateral (el "panel"). El dashboard en sí **no muestra nada de esto**: es solo la pantalla desde la que mirás.

**Parte A: salir del POS y mirar solo el indicador**
1. Seguí en **Offline** (Network → Offline).
2. Salí del POS: en el menú de la app tocá **Dashboard** (o escribí en la barra del navegador `http://localhost:3000/es/dashboard`).
3. Mirá la barra de arriba, a la izquierda de la campanita: el indicador.
**Tenés que ver:** el indicador sigue **ámbar con el número 2**, aunque ya no estés en el POS.
- [ ] OK

**Parte B: abrir el panel**
1. Tocá ese mismo indicador (el ícono de nube de arriba). Se abre una **ventana lateral** que se superpone al dashboard, por la derecha. Esa ventana es el panel. En el celular se abre como un cajón desde abajo.
2. Todo lo que sigue se mira **dentro del panel**, no en el dashboard.
**Tenés que ver dentro del panel:**
- Un título: **"Estado sin conexión"**.
- Debajo, una línea que dice **"Sin conexión"** y otra que dice **"Listo para trabajar sin conexión"** (o qué falta descargar).
- Una sección llamada **"Pendientes"** con **las dos ventas**, cada una con su hora, su total y el medio de pago (efectivo).
- Un texto **"Datos guardados · Actualizado hace…"** y al lado un botón **"Actualizar"** que está **gris y no se puede tocar** (si le pasás el mouse dice "Necesita conexión").
- Un botón **"Instalar la app"**. Este puede no aparecer según el navegador: si no está, no es un error.
3. Cerrá el panel con la **X** (arriba a la derecha) o tocando afuera.
- [ ] OK (indicador con 2, y todo lo del panel)

### Paso 5. Las ventas se suben solas al volver internet
**Hacé:** quedate en el Dashboard con el panel abierto o cerrado, y volvé a internet: Network → **No throttling**. **No toques nada más** y esperá hasta 25 segundos.
**Tenés que ver:**
- Las dos ventas se suben solas (sin que toques nada).
- El indicador se pone **verde** y dice "Se subieron 2" unos 6 segundos, y después vuelve a gris.
- Abrí el panel: en la sección **Sincronizadas** aparecen "Venta #número", el total, un texto "Revisá la orden por si tiene avisos" y un enlace **"Ver la orden"**. Al tocarlo abre la orden en esa tienda.
**Repetí** el paso 3 y este paso con una venta en la tienda **B** (elegila en el POS): también tiene que subir desde el Dashboard.
- [ ] OK (tienda A)
- [ ] OK (tienda B)

### Paso 6. Dentro del POS solo se sube lo de la tienda que estás usando
**Hacé:**
1. Network → **Offline**. En el POS elegí la tienda **B** y hacé una venta en efectivo (queda pendiente).
2. Cambiá en el POS a la tienda **A**. Volvé a **No throttling**.
**Tenés que ver:** mientras estás con la tienda A elegida en el POS, **no** se sube la venta de B: en la barra ámbar del POS aparece como "esperando". Cuando salís del POS (por ejemplo al Dashboard), esa venta de B sube sola.
- [ ] OK

### Paso 7. Una venta rechazada
Una venta "rechazada" es una que el servidor no acepta (por ejemplo, porque el producto ya no existe).
**Hacé:**
1. Network → **Offline**. En el POS (tienda A) vendé en efectivo un producto, por ejemplo "Azúcar 1kg".
2. Abrí **otra ventana de Chrome en modo incógnito**, entrá como **D**, andá a la lista de productos de la tienda A y **borrá o archivá "Azúcar 1kg"**.
3. En la ventana original, Network → **No throttling** y esperá unos segundos.
**Tenés que ver:**
- El indicador se pone **rojo** y dice "1 rechazada: revisala".
- En el panel hay una sección **Rechazadas** con el motivo escrito en lenguaje claro, y dos botones: **"Reintentar ahora"** y **"Descartar"**.
- Probalo con **D**: tocá "Descartar", te pide confirmar, confirmá. La venta desaparece de la lista y, cuando no queda ninguna, el indicador vuelve a gris.
- Probalo con **E** (repetí los pasos 1 a 3 pero entrando como E): al tocar "Descartar" falla con un aviso (E no tiene ese permiso) y la venta **sigue** en la lista.
- [ ] OK con D
- [ ] OK con E

### Paso 8. Abrir y cerrar un turno de caja sin internet (tienda A, cuenta D)
**Antes de empezar (condición previa):** abrir el diálogo **"Abrir caja" una vez CON internet** y cancelarlo. Sin eso, sin internet el diálogo dice "No se pudieron cargar las cajas" (la lista de cajas se guarda en el aparato solo la primera vez que se abre el diálogo con red; ver `branch-plan.md` fila 20). Al abrir el turno te pide un **motivo de la diferencia** si lo contado no coincide con el cierre anterior ($0).
**Resultado de la prueba del 2026-12-09:** abrir sin internet funcionó (toast "la caja quedó abierta en este dispositivo", indicador ámbar y la venta quedó guardada para subir), **pero la barra muestra "No se pudo cargar la caja" y no hay forma de cerrar el turno sin conexión** (`branch-plan.md` fila 21). Por eso el cierre sin internet no se pudo probar.
**Hacé:**
1. Network → **Offline**.
2. En la tienda A, abrí un turno de caja desde la pantalla de cajas (`/es/stores/qa-offline-a/operations/cash-registers`, o desde el POS si te ofrece abrir turno). Después cerrá el turno.
3. Volvé a **No throttling**.
**Tenés que ver:** los movimientos de caja suben solos y en el panel → **Sincronizadas** figuran como **"Apertura de turno"** y **"Cierre de turno · $ monto"**.
- [ ] OK

---

## Bloque 2: cerrar sesión, cambiar de cuenta y perder permisos

### Paso 9. Cerrar sesión con una venta pendiente (con internet)
**Hacé:**
1. Network → **Offline**, hacé una venta en el POS (queda pendiente, indicador ámbar con 1). Volvé a **No throttling** pero **sin esperar a que suba**: apenas vuelva internet, hacé el paso 2 enseguida (si se sube antes, repetí). Para que no suba tan rápido podés bloquear `*/api/health*` (ver Paso 15).
2. Abrí el menú de usuario y tocá **Cerrar sesión**.
**Tenés que ver:** aparece un aviso que dice cuántas ventas quedan sin subir.
3. Tocá **"Cancelar"**: no tiene que cerrar la sesión.
4. Volvé a tocar Cerrar sesión y esta vez **"Cerrar sesión igual"**: te lleva al login.
5. Ahora mirá en DevTools → Application:
   - IndexedDB: **`lanzate_offline` no existe más**; **`lanzate_pos` sigue existiendo** y todavía tiene la venta.
   - Cache Storage → `lanzate-docs-v1`: **vacío**.
   - Local Storage: **no hay claves que empiecen con `pos:`**.
   - Cookies: **no hay cookies que empiecen con `sb-`**.
6. Repetí lo mismo, pero cerrando sesión desde el **botón de cerrar sesión del Dashboard**, y otra vez desde la opción **"Usar otra cuenta"** (aparece en la pantalla de continuar/cambiar de cuenta).
- [ ] OK desde el menú
- [ ] OK desde el Dashboard
- [ ] OK desde "Usar otra cuenta"

### Paso 10. Cerrar sesión sin internet y con una venta pendiente
**Hacé:** entrá como D, Network → **Offline**, hacé una venta (queda pendiente), y cerrá sesión desde el menú de usuario → "Cerrar sesión igual".
**Tenés que ver:** el aviso con la cantidad aparece igual aunque no haya internet. Al confirmar, **la página se recarga entera** y te lleva al login. En Application:
- Cookies: no queda ninguna que empiece con `sb-` (ni las terminadas en `.0`, `.1` ni `-code-verifier`).
- `lanzate_pos` conserva la venta; `lanzate_offline` no existe; `lanzate-docs-v1` está vacío.
- [ ] OK

### Paso 11. Cerrar sesión sin ventas pendientes
**Hacé:** con D logueado y **ninguna** venta pendiente, cerrá sesión desde el menú (primero con internet, después repetí en Offline).
**Tenés que ver:** **no aparece ningún aviso**: cierra directo y se borra todo (también `lanzate_pos` queda sin ventas).
- [ ] OK con internet
- [ ] OK sin internet

### Paso 12. Una venta que se encola justo mientras cerrás sesión
Esta prueba es difícil de acertar; si no te sale en 3 intentos, anotalo y seguí.
**Hacé:** abrí **dos pestañas** de la app con D. En la primera, tocá cerrar sesión y confirmá. Justo antes de que termine (hay un aviso o diálogo abierto), en la segunda pestaña hacé una venta sin internet.
**Tenés que ver:** la venta que se encoló durante el cierre **no se pierde** (sigue en `lanzate_pos`).
- [ ] OK
- [ ] No pude provocarlo

### Paso 13. Entrar con otra cuenta en el mismo aparato
**Hacé:**
1. Como D, Network → **Offline**, hacé una venta (pendiente) y cerrá sesión con "Cerrar sesión igual". Volvé a **No throttling**.
2. Entrá como **Otra**. En el POS o en el Dashboard abrí el indicador.
3. Cerrá sesión de Otra (sin pendientes) y volvé a entrar como **D**.
**Tenés que ver:**
- Con **Otra**: no ve la venta de D, y el panel dice **"1 operación de otro usuario esperando"**. La venta **no se sube**.
- Al volver a entrar como **D**: la venta sube sola.
- [ ] OK

### Paso 14. Cambiar de cuenta sin haber cerrado sesión
**Hacé:** entrá como D. Dejá que termine la precarga. Sin cerrar sesión, borrá a mano las cookies `sb-...` (DevTools → Application → Cookies → seleccioná cada cookie que empiece con `sb-` y apretá Delete). Entrá al login y logueate como **Otra**.
**Tenés que ver:** en Application, `lanzate-docs-v1` se vació y `lanzate_offline` se volvió a crear con los datos de **Otra** (sin los de D).
- [ ] OK

### Paso 15. La sesión se vence con una venta pendiente
**Hacé:**
1. Como D, Network → **Offline**, hacé una venta (queda pendiente).
2. Simulá que la sesión venció: DevTools → Application → Cookies → borrá las cookies que empiecen con `sb-` y terminen en `-auth-token`.
3. Network → **No throttling**.
**Tenés que ver:**
- El indicador se pone **rojo** con el texto "Tu sesión venció: entrá de nuevo para subir 1 pendiente".
- En el panel hay un **banner rojo** con un enlace **"Entrar de nuevo"**.
- La venta **no** pasa a "Rechazada": sigue en **Pendientes**.
4. Tocá "Entrar de nuevo" y entrá otra vez como D: la venta **sube sola** y el rojo desaparece.
**Variante (cola vacía):** con **ninguna** venta pendiente, borrá las cookies de sesión, cambiá a otra pestaña y volvé. Tiene que aparecer el aviso de sesión vencida. Entrá de nuevo desde otra pestaña, volvé a la primera y el aviso se va **sin recargar**.
- [ ] OK con venta pendiente
- [ ] OK variante sin pendientes

### Paso 16. Dos pestañas abiertas a la vez
**Hacé:** como D abrí **dos pestañas** de la app. Network → **Offline** en una, hacé una venta (pendiente); después Network → **No throttling**.
**Tenés que ver:** la venta sube **una sola vez** (en la lista de ventas de la tienda hay una sola, no dos) y sin ningún mensaje de error falso. Cerrá una pestaña: la otra sigue funcionando y subiendo.
- [ ] OK

### Paso 17. Internet "falso" (wifi sin salida) al cerrar sesión
**Hacé:** conectá la computadora a una wifi y **desconectá el cable del router a internet** (el wifi sigue activo pero sin internet). Con una venta pendiente o sin ella, cerrá sesión desde el menú.
**Tenés que ver:** el cierre **no se queda girando**: a los **5 segundos** cierra igual de forma local y te lleva al login.
- [ ] OK
- [ ] No pude probarlo (no tengo cómo cortar internet del router)

### Paso 18. Eliminar cuenta (cuenta Descartable)
**Cómo funciona de verdad:** al tocar "Eliminar cuenta" (pide un motivo de al menos 10 caracteres y la contraseña) la cuenta queda **programada para eliminación en 30 días**; la pantalla muestra una cuenta regresiva y "Cancelar eliminación", y la sesión sigue abierta. El borrado del aparato (incluida la cola de ventas) ocurre recién cuando la cuenta **se anonimiza** al terminar el plazo.
**Hacé:** entrá como **Descartable**, dejá una venta pendiente, andá al perfil → zona peligrosa y eliminá la cuenta. Para no esperar 30 días, marcá la cuenta como anonimizada en la base (`update public.users set is_anonymized = true, anonymized_at = now() where id = 'qa_u_descartable'`) y dejá la pantalla abierta.
**Tenés que ver:** a los ~20 segundos la pantalla lo detecta y te lleva a `/login?message=account_deleted`; se borra todo lo guardado en el aparato, **también las ventas pendientes** (sin bases `lanzate_*`, sin páginas guardadas), `Local Storage` vacío, sin cookies `sb-`.
**Resultado del 2026-12-11:** pasó (con la venta pendiente de la tienda X en la cola, que se borró sin subirse). La cuenta Descartable quedó anonimizada: para repetir el paso hay que recrearla.
- [ ] OK

### Paso 19. Perder el permiso de vender (empleado E)
**Hacé:**
1. Entrá como **E** en Chrome. Dejá que termine la precarga (un minuto).
2. En otra ventana (incógnito) entrá como **D**, andá a **Empleados** de la tienda B y **quitale a E el permiso de crear órdenes** (`can_create_orders`).
3. Volvé a la ventana de E. Cambiá de pestaña y volvé (eso dispara la revisión), o apagá y prendé el wifi.
**Tenés que ver:** aparece un aviso **"Perdiste acceso a «QA Offline B»"** (o similar), y en Application → IndexedDB → `lanzate_offline` desaparecen los datos de venta de la tienda B.
- [ ] OK

---

## Bloque 3: cuando hay red pero el servidor no contesta

La app comprueba que haya internet de verdad pidiendo la dirección `/api/health` al servidor.

### Paso 20. Bloquear esa comprobación
**Hacé:**
1. DevTools → pestaña **Network**. Apretá **Ctrl+Shift+P**, escribí **"Network request blocking"** y elegí "Show Network request blocking". Se abre un panel.
2. En ese panel tocá el **+** y escribí `*/api/health*`. Asegurate de que esté tildado "Enable network request blocking".
3. Recargá la página y esperá hasta **20 segundos**.
**Tenés que ver:**
- El indicador pasa a gris, como sin conexión.
- En el panel dice **"Hay red, pero no llegamos al servidor"**.
- En el POS, el puntito de **"Red"** (arriba) queda **ámbar**, no gris.
- Los botones del Dashboard que necesitan guardar algo (por ejemplo **"Crear tienda"**) aparecen **deshabilitados**.
- (Corregido tras la prueba del 2026-12-11) Si cobrás una venta en el POS en este estado, **la venta llega igual al servidor** y no se encola: solo se encola si falla el pedido de la venta. Para forzar la cola hay que hacer fallar la acción del servidor, no solo `/api/health`.
4. Sacá el bloqueo (destildá "Enable network request blocking") y esperá hasta 20 segundos: tiene que volver a **"Con conexión"** solo.
- [ ] OK

### Paso 21. Internet muy lenta
**Hacé:**
1. En Network, en la lista **"No throttling"**, elegí **"Add…"** (agregar perfil). Creá un perfil con **Latency = 9000 ms** (nombre cualquiera, por ejemplo "lento"). Elegilo.
2. Mirá en la lista de pedidos el que dice `health`: después de **8 segundos** aparece como cancelado ("(canceled)") y el estado queda como **"Hay red, pero no llegamos al servidor"**.
3. Creá otro perfil con **Latency = 3000 ms** y elegilo: tiene que seguir en **"Con conexión"**.
4. Volvé a **No throttling** y comprobá que se recupera.
- [ ] OK

### Paso 22. Cuántos pedidos de comprobación se hacen
**Hacé:** en Network escribí `health` en el cuadro de filtro. Con internet y sin ventas pendientes mirá la lista un par de minutos.
**Tenés que ver:** un pedido al cargar la página y uno cada vez que **volvés a la pestaña** desde otra, pero **ninguno repetido cada pocos segundos**. Con una venta pendiente que no puede subir (por ejemplo con el bloqueo del paso 20), tiene que haber **un pedido cada 20 segundos**.
- [ ] OK

### Paso 23. Modo avión de verdad
**Limitación (prueba del 2026-12-11):** con la app en `localhost` este paso no es concluyente. El servidor está en la misma computadora, así que `/api/health` sigue respondiendo con el wifi apagado, y el navegador puede no disparar `offline`/`online` si hay adaptadores virtuales (VPN, WSL, Hyper-V). En esa prueba, durante 2 minutos con el wifi apagado y vuelto a prender, no hubo ningún evento y el indicador no cambió. Para probarlo de verdad hay que abrir la app desde una vista previa de Vercel o desde otro aparato.
**Hacé:** activá el modo avión del sistema (o apagá el wifi). Después volvé a prenderlo.
**Tenés que ver:** el indicador pasa a "Sin conexión" **enseguida**. Al volver el wifi pasa a "Con conexión" en unos segundos.
- [ ] OK

*(Opcional, solo si tenés un celular modesto: dejá la app abierta unos minutos con una sesión iniciada y fijate si el celular se calienta o gasta batería de más. Anotalo.)*

---

## Bloque 4: perder acceso a una tienda y las páginas guardadas (`DELETE_DOCS`)

Las "páginas guardadas" son las que la app deja en `Cache Storage → lanzate-docs-v1` para abrirlas sin internet. Cuando un empleado pierde el acceso a una tienda, esas páginas de esa tienda tienen que borrarse.

### Paso 24. Ver qué páginas se guardaron
**Hacé:**
1. Entrá como **E**. Abrí `http://localhost:3000/es/stores/qa-offline-a` y después `http://localhost:3000/es/new-sale`.
2. Esperá hasta que el indicador diga **"Listo para trabajar sin conexión"** (abrí el panel para verlo).
3. DevTools → Application → Cache Storage → `lanzate-docs-v1`. **Anotá la lista de direcciones** que ves (o sacá captura).
**Tenés que ver:** direcciones que incluyan `/es/stores/qa-offline-a`, `/es/stores/qa-offline-a/operations` y también las de la tienda B y `/es/dashboard`.
- [ ] OK (lista anotada)

### Paso 25. Quitarle a E el acceso a la tienda A
**Hacé:**
1. En otra ventana (incógnito), entrá como **D**, abrí la tienda A → **Empleados** y **quitá o desactivá a E**.
2. Volvé a la ventana de E, con internet. Cambiá de pestaña y volvé, o apagá y prendé el wifi. Esperá unos segundos.
**Tenés que ver:**
- Aparece un aviso **"Perdiste acceso a «QA Offline A»"**.
- En `lanzate-docs-v1` **ya no están** las direcciones de la tienda A (`/es/stores/qa-offline-a` y `/es/stores/qa-offline-a/operations`, tanto con `/es/` como con `/en/`).
- **Siguen** `/es/dashboard` y las páginas de la tienda B.
- [ ] OK

### Paso 26. Esa página ya no se abre sin internet
**Hacé:** como E, Network → **Offline** y abrí `http://localhost:3000/es/stores/qa-offline-a`.
**Tenés que ver:** la pantalla **"sin conexión"**, **no** la página guardada de la tienda.
- [ ] OK

### Paso 27. Perder solo el permiso de vender (la página se conserva)
**Resultado del 2026-12-11 (corrige lo que decía este paso):** quitarle a un empleado solo `can_create_orders` **sí cuenta como perder la tienda**: el servidor deja de incluir esa tienda en su lista (`getOfflineSessionAction` devolvió `stores: []`), así que se borran **también las páginas guardadas** de esa tienda (`/es/stores/qa-offline-b` desapareció de `lanzate-docs-v1`) y sus datos de `lanzate_offline`. Coincide con la etapa 5 ("Perdiste acceso a «X»"). Las páginas solo se conservan cuando la tienda sigue en la lista con `canSell: false`, algo que esta prueba no pudo provocar.
**Hacé:**
1. Como D, **volvé a agregar a E a la tienda A** si querés (opcional). Después en la tienda **B** → Empleados, quitale a E solo el permiso de crear órdenes (sin sacarlo de la tienda).
2. En la ventana de E, con internet, cambiá de pestaña y volvé.
**Tenés que ver:** en `lanzate-docs-v1` **siguen** las páginas de la tienda B (todavía es empleado), pero en IndexedDB → `lanzate_offline` **desaparecieron los datos de venta** de B (ya no puede vender ahí).
- [ ] OK

### Paso 28. Si justo no hay respuesta, se reintenta
**Hacé:** con un empleado que ya perdió el acceso (como en el paso 25), antes de disparar la revisión poné en Application → **Service Workers** la casilla **"Offline"**. Disparala (cambiar de pestaña y volver).
**Tenés que ver:** **no** aparece el aviso "Perdiste acceso" mientras estás así. Desmarcá "Offline", disparala de nuevo: ahora sí se borra y aparece el aviso.
- [ ] OK

---

## Bloque 5: celulares, otros navegadores y aspecto

### Paso 29. Celular (Chrome Android, o emulación desde DevTools)
Para emular: DevTools → ícono de celular/tablet (arriba a la izquierda del panel, o Ctrl+Shift+M) y elegí un modelo.
**Hacé:** abrí el Dashboard y tocá el indicador.
**Tenés que ver:** el indicador **entra en la barra de arriba sin tapar la campanita**. El panel se abre **como un cajón desde abajo**, con un botón de cerrar arriba a la derecha, y se puede desplazar.
- [ ] OK

### Paso 30. iPhone con Safari
Solo si tenés un iPhone.
**Hacé:** entrá a la app (con la dirección de un entorno al que el iPhone llegue, no `localhost`). Probá en el navegador y también con la app **instalada** en la pantalla de inicio (Compartir → Agregar a pantalla de inicio). Activá el modo avión y desactivalo.
**Tenés que ver:**
- El indicador y el panel se ven y **cambian de estado** con el modo avión.
- **"Instalar la app"** muestra instrucciones de 3 pasos.
- La app **instalada** te pide iniciar sesión de nuevo (no comparte la sesión del navegador) y vuelve a precargar.
- Anotá si en Safari aparece la franja "Estás viendo una copia guardada · actualizado hace…" en las pantallas de inicio sin internet. Si no aparece, anotalo: significa que `GET_SERVE_INFO` no funciona en Safari.
- [ ] OK
- [ ] No tengo iPhone

### Paso 31. Textos y colores
**Hacé:** recorré los cuatro estados del indicador (gris sin conexión, ámbar pendiente, verde subido, rojo rechazada o sesión vencida) pasando el mouse por cada uno. Hacelo en tema claro y en tema oscuro, y después entrá a `http://localhost:3000/en/dashboard` para ver los textos en inglés.
**Tenés que ver:** cada estado tiene un **texto** además del color (no se distingue solo por el color), todo se lee bien en ambos temas y los textos en inglés están traducidos (por ejemplo "Pending", "Rejected"). En el POS, la barra ámbar de **"Ventas sin subir"** funciona como siempre: abre la lista, y "Reintentar ahora" y "Descartar" andan.
- [ ] OK

### Paso 32. Otros navegadores (matriz de dispositivos)
Para **cada navegador** de la lista, probá lo mismo: (1) instalar la app o ver por qué no se puede, (2) entrar y esperar la precarga, (3) apagar internet y recargar `/es/new-sale`, (4) vender sin internet, (5) abrir y cerrar un turno, (6) cerrar sesión con una venta pendiente. Anotá qué anduvo y qué no.
- [ ] Chrome de escritorio
- [ ] Edge de escritorio
- [ ] Chrome Android
- [ ] Safari iPhone (en el navegador e instalada)
- [ ] Safari de macOS
- [ ] Firefox de escritorio (se espera que **no** se pueda instalar, pero que el modo sin internet funcione)
- [ ] Firefox Android
- [ ] (Opcional, si podés esperar) Safari iPhone sin abrir la app **7 días**: ¿se conservan los datos?

---

## Al terminar

1. Pasá los resultados de la matriz (paso 32) a `agent-os/audits/offline-pwa.md` y corregí `agent-os/specs/2026-12-05-offline-pwa-compliance/spec.md` §10.5 con lo que viste.
2. Si todo anduvo, las etapas 5 y 7 y `DELETE_DOCS` pasan a "hecha" en `tasks.md`.
3. Si ya no necesitás los datos de prueba, pedime que los limpie (se borran solo las filas `qa_*` y las cuentas `qa-offline-*`).
