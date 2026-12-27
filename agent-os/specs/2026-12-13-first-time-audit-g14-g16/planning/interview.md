# Entrevista: auditoría de registro (G16) y estados vacíos (G14)

## Lo que ya existe en el código

Verificado leyendo el código el 2026-12-13 (no se probó en navegador).

**G16, de «crear cuenta» al primer ingreso**
- Registro: `app/[locale]/(public)/signup/page.tsx` (formulario email + contraseña + repetir contraseña, Google y Facebook). El formulario es `features/auth/components/SignupForm.tsx:47-95`; al terminar manda a `/signup/confirmation` (`SignupForm.tsx:59`).
- Pantalla «Revisá tu bandeja de entrada»: `app/[locale]/(public)/signup/confirmation/page.tsx`. No muestra a qué correo se mandó. El reenvío (`features/auth/components/ResendConfirmationForm.tsx:17,31`) pide **volver a escribir el email**. El único botón grande es «Volver a iniciar sesión».
- «¿Necesitás ayuda? Contactanos» está **deshabilitado con el tooltip "próximamente"** en el registro (`signup/page.tsx:104-110`) y en la confirmación (`confirmation/page.tsx:60-66`).
- Textos de la confirmación (`messages/es.json:388-415`): sin tildes («confirmacion», «electronico», «sesion») y mezcla de tuteo y voseo («Confirma tu correo» / «Revisá»; el panel del registro dice «Únete» y «Empieza»).
- Alta en la base: `handleSignupAction` (`features/auth/actions/handle-signup.action.ts`) solo crea el usuario de Supabase; la fila propia se crea al hacer clic en el enlace del correo, en `app/auth/callback/route.ts` (`:176-244`). Un correo nunca confirmado no se guarda.
- Después del clic: `app/auth/callback/route.ts:228-233` manda a `/accept-terms?redirect=<destino>` si `termsAcceptedVersion === 0` o falta la fecha de nacimiento; si no, a `/dashboard` (o a reclamar órdenes si hay pedidos anónimos con ese email, `:197-210`).
- Aceptar términos: `app/[locale]/(legal)/accept-terms/page.tsx` + `features/legal/components/accept-terms-button.tsx` (fecha de nacimiento obligatoria, casilla «Soy mayor de 18 años y acepto…», botón «Acepto los términos y condiciones»; al aceptar va a `/dashboard` o al destino). Título de primera vez: «Bienvenido a Lanzate» (`messages/es.json:8746+`). Misma regla en `features/layout/components/private-shell.tsx:104` (red de seguridad para quien entra sin pasar por el callback).
- Hoy no hay nada entre «términos aceptados» y el dashboard: de ahí en más es G1 (ya hecho).
- Login: `app/[locale]/(public)/login/page.tsx`, mensajes por `LoginPageMessage.tsx`. Una cuenta sin confirmar que intenta entrar: no se revisó en este mapa (a verificar en la auditoría).

**G14, estados vacíos**
- Componente global `EmptyState` (`features/global/components/empty-state/`), regla en refactor-log (borde punteado, `rounded="control"`, `size="compact"` para paneles chicos, acción en `action`).
- Pantallas con vacío real hoy (texto en `messages/es.json`):
  - Productos: ya hecho en G4 (`product-list-container.tsx:160`).
  - Órdenes: `order-list-container.tsx:76`; «No se encontraron órdenes» + dos líneas (`es.json:5643-5645`). El título dice «no se encontraron» aunque la tienda sea nueva. Sin botón.
  - Empleados: `employees-page-content.tsx:181`; «Todavía no hay empleados ni invitaciones en esta tienda.» (`es.json:5003`). Zona de Arturo.
  - Campañas (promociones): `sale-event-list-container.tsx:84`; «¡Todavía no tenés campañas! Creá una para empezar.» (`es.json:4262`). No dice qué es una campaña.
  - Promociones (otra pantalla en el menú): título «Todavía no hay promociones» (`es.json:7820`); a ubicar a cuál pantalla pertenece.
  - Sucursales: `branch-list-container.tsx:117`; «Sin sucursales» / «Todavía no tenés sucursales…» (`es.json:2019-2021`). En una tienda propia nunca pasa (siempre hay una principal).
  - Cajas: `cash-registers-page-content.tsx:180-186`; «Esta tienda no tiene sucursales activas» / lista vacía de cajas (`es.json:2666`). Sin botón en el vacío.
  - Lotes: `product-expiry/components/batch-list-empty-state.tsx`; Reportes: `expiry-reports-container.tsx:46` (`es.json:4560-4561`, explica bien).
  - Temas de apariencia: `store-theme-empty-state.tsx`.
  - Otros con `EmptyState`: notificaciones, retiros, historial de actividad, facturación, caja del POS (`pos-cash-shift-panel.tsx:112`), perfil (likes, actividad).
- **Proveedores, órdenes de compra y categorías son páginas «próximamente»** (`StoreComingSoon`: `operations/suppliers`, `operations/purchase-orders`, `products/categories`). No tienen estado vacío que auditar.
- La tabla de §5.4 del catálogo original pedía verificar: Productos, Órdenes, Empleados, Proveedores, Órdenes de compra, Categorías, Promociones. El catálogo no lista «las nueve pantallas» con nombre: hay que fijarlas.

**Reglas heredadas (refactor-log y spec anterior):** componentes globales (no `<button>` a mano, no tocar `Item`), esquinas cuadradas, copy cálido, sin marca guardada en la base (solo `localStorage`), sin el nombre de la persona en textos de bienvenida, textos en `es` y `en`.

**Choques y zonas compartidas:** empleados, sucursales y notificaciones son zona de Arturo (feature-pipeline §4). Los textos legales y lo que se envía por correo se anotan en `agent-os/legal/06` (AGENTS.md); la plantilla del correo de confirmación la manda Supabase y su contenido no está en este código (a confirmar).

## Ronda 1

**Preguntas hechas:**
1. Alcance: ¿solo auditar o también corregir? (opciones: A corregir lo chico, solo textos y estructura, y documentar el resto / B solo auditar y documentar / C corregir todo lo que aparezca; recomendada: A)
2. Pantallas de G14 (opciones: A las que tienen lista real: órdenes, empleados, campañas, promociones, sucursales, cajas, lotes, reportes de vencimiento y temas de apariencia, dejando productos ya resuelto y proveedores, órdenes de compra y categorías afuera por ser «próximamente» / B A más las tres «próximamente» para decidir qué mostrar / C solo las seis del catálogo; recomendada: A)
3. Criterio único (opciones: A fijarlo ahora como regla escrita y aplicarlo en esta rama / B decidirlo primero y aplicarlo en otra rama / C no escribirlo, ajustar pantalla por pantalla; recomendada: A)
4. Límites (opciones: A tocar pantallas y textos de registro y vacíos, sin tocar flujo de términos, correos ni textos legales, y con aviso a Arturo por empleados y sucursales / B incluir también el flujo de términos y el correo / C no tocar nada de zonas de Arturo; recomendada: A)

**Respuestas del usuario:**
1. Alcance: «Corregir lo chico» (arreglar textos, tildes, voseo, botones «próximamente» y vacíos sin explicación; lo grande queda anotado para después).
2. Pantallas de G14: «Esas más las tres «próximamente»» (Órdenes, Empleados, Campañas, Promociones, Sucursales, Cajas, Lotes, Reportes de vencimiento, Temas de apariencia, MÁS Proveedores, órdenes de compra y categorías: decidir qué mostrar mientras no existan).
3. Criterio: «Fijarlo y aplicarlo ahora» (escrito en el refactor-log, con variantes sin permiso y con filtros, aplicado en esta misma rama).
4. Límites: «Pantallas y textos sí; flujo y correo no» (no tocar el flujo de términos, el contenido del correo de confirmación ni los textos legales: solo anotar en agent-os/legal/06 si corresponde; empleados y sucursales solo texto, con aviso a Arturo).

**Lo que queda abierto:** nada.

## Ronda 2
Sin preguntas nuevas. Entrevista cerrada; se escribió `requirements.md`.
Hallazgo extra de esta ronda: el login ya ofrece reenviar la confirmación cuando la cuenta no está confirmada (error `emailNotConfirmed`, spec 2026-06-28-auth-flows-polish); falta verlo en el navegador. También hay otras páginas «próximamente» (`StoreComingSoon`): docs de tienda, ajustes, soporte, notificaciones y docs del perfil.
