# Requisitos: corrección de registro (G16) y estados vacíos (G14)

Pedido de Horacio, 2026-12-13. Decisiones del usuario (✅). Leyenda: ✅ decidido, 💡 nota o sugerencia, ❓ abierto.

## Qué hay hoy (verificado leyendo el código, no en navegador)

**G16, de «crear cuenta» al primer ingreso**

| Pieza | Dónde | Estado |
|---|---|---|
| Registro (email, contraseña, repetir, Google, Facebook) | `app/[locale]/(public)/signup/page.tsx`, `features/auth/components/SignupForm.tsx:47-95` | Al terminar manda a `/signup/confirmation` (`:59`) |
| «Revisá tu bandeja de entrada» | `app/[locale]/(public)/signup/confirmation/page.tsx` | No dice a qué correo se mandó; el reenvío pide volver a escribir el email (`ResendConfirmationForm.tsx:17,31`) |
| «¿Necesitás ayuda? Contactanos» | `signup/page.tsx:104-110`, `confirmation/page.tsx:60-66` | Botón deshabilitado con tooltip «próximamente» |
| Textos de confirmación | `messages/es.json:388-415` | Sin tildes y con tuteo/voseo mezclado; el panel del registro dice «Únete» y «Empieza» |
| Alta en la base | `app/auth/callback/route.ts:176-244` | Se crea al hacer clic en el enlace; un correo nunca confirmado no se guarda |
| Después del clic | `app/auth/callback/route.ts:228-233` | A `/accept-terms` si faltan términos o fecha de nacimiento; si no, a `/dashboard` |
| Aceptar términos | `app/[locale]/(legal)/accept-terms/page.tsx`, `features/legal/components/accept-terms-button.tsx` | Fuera de alcance (ver abajo) |
| Login con cuenta sin confirmar | `app/[locale]/(public)/login/page.tsx`, `LoginPageMessage.tsx`, `login-form` | Ya existe el aviso `emailNotConfirmed` con botón de reenvío (spec 2026-06-28-auth-flows-polish); **no se vio en el navegador** |

**G14, estados vacíos** (componente global `EmptyState`, regla en el refactor-log)

| Pantalla | Dónde | Hoy |
|---|---|---|
| Productos | `product-list-container.tsx:160` | Ya resuelto en G4 |
| Órdenes | `order-list-container.tsx:76`, `es.json:5643-5645` | «No se encontraron órdenes», sin botón; no distingue tienda nueva de filtro sin resultados |
| Empleados (zona de Arturo) | `employees-page-content.tsx:181`, `es.json:5003` | «Todavía no hay empleados ni invitaciones en esta tienda.» |
| Campañas | `sale-event-list-container.tsx:84`, `es.json:4262` | «¡Todavía no tenés campañas! Creá una para empezar.»; no explica qué es |
| Promociones | `es.json:7820` | «Todavía no hay promociones»; a ubicar a qué pantalla pertenece |
| Sucursales (zona de Arturo) | `branch-list-container.tsx:117`, `es.json:2019-2021` | En una tienda propia nunca pasa (siempre hay una principal) |
| Cajas | `cash-registers-page-content.tsx:180-186`, `es.json:2666` | Sin botón en el vacío |
| Lotes | `batch-list-empty-state.tsx` | A revisar |
| Reportes de vencimiento | `expiry-reports-container.tsx:46`, `es.json:4560-4561` | Explica bien; referencia |
| Temas de apariencia | `store-theme-empty-state.tsx` | A revisar |
| Proveedores, órdenes de compra, categorías | `operations/suppliers`, `operations/purchase-orders`, `products/categories` (`page.tsx`) | Páginas `StoreComingSoon`, sin estado vacío |

💡 Otras páginas «próximamente» que usan `StoreComingSoon` y no están en el pedido: `docs` de la tienda, `profile/settings`, `profile/settings/notifications`, `profile/support`, `profile/docs`. Quedan anotadas, no se tocan.

## Problema

Quien crea su primera cuenta pasa por pantallas con textos sin tildes, voseo mezclado y un botón de ayuda que no funciona. Al entrar a pantallas sin datos, algunos vacíos no explican qué es la sección ni qué hacer, otros mezclan «tienda nueva» con «el filtro no encontró nada», y tres secciones del menú son «próximamente» sin criterio común sobre qué mostrar. Nunca se revisó el tramo de registro ni se fijó una regla única de vacíos.

## Decisiones

1. ✅ **Alcance: corregir lo chico.** Se arreglan textos, tildes, voseo, botones «próximamente» y vacíos sin explicación. Lo grande (por ejemplo, rediseñar el reenvío para que recuerde el correo, crear guías nuevas) se anota como pendiente para otra rama.
2. ✅ **Pantallas de G14:** Órdenes, Empleados, Campañas, Promociones, Sucursales, Cajas, Lotes, Reportes de vencimiento, Temas de apariencia, **más** Proveedores, órdenes de compra y categorías (decidir qué mostrar mientras no existan). Productos queda como está (G4).
3. ✅ **Criterio único: fijarlo y aplicarlo ahora.** Se escribe en el refactor-log, con variantes **sin permiso** y **con filtros**, y se aplica en esta misma rama.
4. ✅ **Límites: pantallas y textos sí; flujo y correo no.** No se toca el flujo de términos, el contenido del correo de confirmación ni los textos legales. Si algo cae en lo legal (AGENTS.md), solo se anota una fila en `agent-os/legal/06`. En empleados y sucursales se cambia solo texto, con aviso previo a Arturo.
5. 💡 **Partir el trabajo:** conviene en dos etapas dentro de la misma rama: (a) G16, que es de textos de auth y es chico; (b) G14, que fija el criterio y lo aplica pantalla por pantalla. No hace falta separar en ramas distintas. Se propone, no está decidido por el usuario.
6. 💡 **Qué mostrar en las tres «próximamente»:** el criterio decide; la propuesta es mantener la página «próximamente» pero con una línea que explique para qué servirá la sección, sin botones que no llevan a ningún lado. El plan lo concreta.

## Fuera de alcance / pendiente anotado

- Flujo de aceptar términos (`accept-terms`, `private-shell.tsx:104`) y textos legales.
- Contenido del correo de confirmación (lo envía Supabase; su plantilla no está en este código).
- Rediseño del reenvío en la pantalla de confirmación (mostrar a qué correo se mandó, no pedirlo de nuevo): grande, queda anotado.
- Hacer funcionar «Contactanos»: solo se corrige el botón deshabilitado (ver requisito 4), no se construye soporte.
- Construir proveedores, órdenes de compra o categorías.
- Estructura o lógica de empleados y sucursales (solo texto).
- Otras páginas «próximamente» (docs, ajustes, soporte, notificaciones del perfil).
- Guías de primera venta (G5) y medios de pago (G6).

## Requisitos

Etapa G16 (registro), atados a la decisión 1:
1. Los textos del registro y de «Revisá tu bandeja de entrada» (`es.json:388-415` y el panel del registro) tienen tildes correctas y un único voseo («Unite», «Empezá», «Confirmá»). La versión en inglés se revisa por paridad de claves.
2. El botón «¿Necesitás ayuda? Contactanos» deja de ser un botón deshabilitado con tooltip «próximamente»: se quita o se reemplaza por algo que funcione sin construir soporte (el plan propone cuál). 💡 La opción más barata es quitarlo.
3. Ningún texto toca el flujo de términos ni lo legal. Si un cambio de texto cae en lo que se anota (AGENTS.md), se agrega fila en `agent-os/legal/06`.

Criterio de vacíos, atados a la decisión 3:
4. El refactor-log tiene una sección con la regla de estados vacíos: qué dice el título, qué explica la línea de apoyo, cuándo lleva acción, y cómo se distinguen la variante «sin permiso» (no ofrece acción que la persona no puede hacer) y la variante «con filtros» (dice que el filtro no encontró nada y ofrece limpiarlo, sin tratarlo como tienda nueva).
5. La regla se aplica con el componente global `EmptyState` (sin `<div>` a mano), con textos en `es` y `en`.

Pantallas, atadas a las decisiones 1, 2 y 4:
6. Órdenes: distingue tienda sin pedidos de filtro sin resultados; el título deja de decir «no se encontraron» cuando no hay ningún pedido; explica de dónde llegan los pedidos.
7. Campañas: el vacío explica qué es una campaña en una línea.
8. Promociones: se ubica a qué pantalla pertenece el texto de `es.json:7820` y se alinea con la regla.
9. Cajas, Lotes y Temas de apariencia: se revisan contra la regla; los que no la cumplen se ajustan (explicación y, si corresponde, acción).
10. Reportes de vencimiento: se usa como referencia; solo se toca si la regla lo exige.
11. Empleados y Sucursales: solo se cambia el texto, sin tocar estructura ni permisos. Antes de implementar se avisa a Arturo con la lista de archivos.
12. Proveedores, órdenes de compra y categorías: muestran qué serán y que todavía no están disponibles, con el mismo patrón que las demás, sin botones que no llevan a ningún lado.
13. Cada pantalla tiene su variante sin permiso cuando la lista se ve con permiso de lectura pero la acción de crear no corresponde.

Calidad:
14. Los textos nuevos están en `es.json` y `en.json`, junto a la clave hermana más cercana, sin marca de nombre de la persona.
15. Los tests de los componentes tocados están actualizados y no se agregan errores de tipos ni de lint.
16. El refactor-log suma una fila al historial con esta rama.

## Prueba manual de G16 (paso aparte, la hace el usuario)

Es una auditoría en navegador, porque el código no alcanza para saberlo. Hay que probarla con cuentas nuevas (correos de prueba) y anotar qué se ve:
1. Crear cuenta con email y contraseña: qué se ve en `/signup/confirmation` (correo mostrado, botón de reenvío, ayuda).
2. **Sin confirmar el correo**, ir a login e intentar entrar: qué mensaje aparece y si ofrece reenviar la confirmación (el código dice que sí; falta verlo).
3. Hacer clic en el enlace del correo: dónde se cae (términos, dashboard o reclamo de pedidos) y cuánto se tarda.
4. En `/accept-terms`: qué ve una persona de primera vez (solo observar; no se cambia).
5. Primer ingreso al dashboard: que aparezca la guía de G1 y nada más intermedio raro.
6. Repetirlo con Google y con el mismo correo ya registrado (qué dice el registro si ya existe).
7. Mirar el correo recibido: asunto, idioma y tuteo/voseo; solo anotar para pasarlo a la abogada o a Supabase, no se cambia.

Resultado: lista de hallazgos que alimenta los textos del requisito 1 y las anotaciones de «Fuera de alcance».

## Choques y avisos

- Zonas de Arturo: `employees-page-content.tsx`, `branch-list-container.tsx` y los textos de empleados y sucursales en `es.json`/`en.json`. Avisar antes de implementar.
- `messages/es.json` y `en.json` son compartidos: conviene commitear rápido para evitar choques con otras sesiones.
- Sin cambios de base de datos ni de permisos.

## Preguntas abiertas ❓

Ninguna.
