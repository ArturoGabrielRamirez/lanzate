# Verificación V6: Área 06 Contenido de usuarios y capa social

| Campo | Valor |
|---|---|
| Área | 06 Contenido de usuarios y capa social |
| Informe verificado | `agent-os/audits/legal-2026-12/06-contenido-de-usuarios-y-capa-social.md` |
| Versión auditada | v0.116.0 (dev c9ce2b8bf) |
| Fecha | 2026-12-12 |
| Verificador | V6 (etapa 11, ola B) |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Método: solo lectura de código (Read, Grep, Glob), sin leer otros informes. Evidencia propia; las negativas se repitieron con otros patrones y carpetas. No se valoró severidad ni interpretación jurídica. Las rutas son relativas a la raíz del repo.

## 1. Muestra al 100%: brechas «bloquea lanzar» / «bloquea cobrar»

La sección 3 tiene exactamente tres filas «bloquea lanzar» (L-06-01, L-06-04, L-06-06) y ninguna «bloquea cobrar». Coincide con el resumen (3 / 0 / 7 corregir pronto / 4 pueden esperar: conté 7 y 4 en la tabla).

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| L-06-01 (no hay botón ni canal de denuncia) | confirmada | Grep `denunc\|reportContent\|abuse\|moderat\|takedown\|flagContent\|hideReview` (insensible a mayúsculas) en todo el repo `*.ts,*.tsx,*.json,*.prisma,*.sql`: solo `product-status.constants.ts:27` (comentario «awaiting moderation»), `reserved-usernames.ts:25,43` (nombres reservados), `schema.prisma:309` (comentario de fraude) y un comentario de test de ventas. Grep `report\|block\|bloque\|denunc\|moderat` en `features/user-profile`, `features/likes`, `app/[locale]/u`: solo «blocked» de me gusta, clases CSS `block` y un test; `app/[locale]/u`: 0. `messages/`: los únicos «Reportar/Report» son de lotes de vencimientos (`es.json:4400-4584`, `en.json:4484,4554`). Pie de la tienda `storefront-footer.tsx:123-130`: solo arrepentimiento y condiciones de venta. Categorías del contacto `contact-categories.ts:1-9` y `contact-form.schema.ts:6-9`: 7 categorías, ninguna de denuncia. | Ninguna. |
| L-06-04 (textos de interruptores; contador de me gusta con interruptor apagado) | confirmada | `messages/es.json:484-493` y `en.json:528-536` (perfil), `es.json:8645-8654` y `en.json:8646-8654` (diálogo): «Mostrar actividad: Otros usuarios pueden ver tu historial de actividad», sin mencionar compras. El feed incluye compras completadas con tienda y fecha (`get-public-activity-sources.data.ts:50-67`, `get-public-activity.service.ts:66-72`) y seguimientos aceptados (`:68-77`, `:73-80`). El encabezado se dibuja siempre (`app/[locale]/u/[username]/page.tsx:142`) con avatar, banner, nombre, `@usuario` y ubicación si `showLocation` (`user-profile-header.tsx:184-201`). El contador: `page.tsx:161` pasa `user._count.productLikes + storeLikes` sin mirar `showLikedProducts`; `profile-stats.tsx:60-66` lo muestra siempre y `canViewLikes` (`page.tsx:164`) solo gobierna el clic. Matiz: el contador y las estadísticas solo se ven cuando `canViewContent` (`page.tsx:120,153`), o sea perfil público o seguidor aceptado; el informe ya lo dice en A-06-09. | Ninguna. |
| L-06-06 (la compuerta de edad no está en acciones sociales ni en `/u`) | imprecisa | Cierto para `/u` y las acciones: `features/legal/utils/age.ts:37-40` (`isAdult`) solo la usa el flujo de aceptar términos; Grep `termsAcceptedVersion\|needsTermsAcceptance\|birthDate\|isAdult` en `features/likes`, `features/user-profile` (salvo tests), `app/[locale]/u`: 0. `require-auth.ts:30-58` solo valida sesión y busca el `User`. `app/[locale]/u/layout.tsx:32-69` no gatea. `proxy.ts:169` es un comentario. Las compuertas reales: `app/auth/callback/route.ts:262-267` y `private-shell.tsx:92-103`. **Pero hay una compuerta que el informe no menciona**: `features/auth/services/issue-store-session.service.ts:116-126` llama `needsTermsAcceptance` (`needs-terms-acceptance.ts:9-15`, que exige `birthDate`) antes de emitir la sesión de tienda, así que en el dominio de una tienda no se obtiene sesión sin haber pasado la pantalla de edad. | Matizar L-06-06 y A-06-17: la compuerta falta en `/u` y en las acciones de servidor (me gusta, seguir, reseñar) llamadas con la sesión del dominio raíz, pero el traspaso de sesión a la tienda (`issue-store-session.service.ts:124`) sí exige términos y fecha de nacimiento. Corregir las frases «ni en la tienda pública» (A-06-17) y listar este archivo en la evidencia. La conclusión («bloquea lanzar» no la valoro) se sostiene para `/u` y las acciones. |

## 2. Muestra del resto de las filas de las secciones 2 y 3

Universo fuera del 100%: unas 56 filas (A-06-01 a 20, 6 de la tabla 2.2, PS-01 a 19, L-06-02, 03, 05, 07 a 14). El 25% son 14; mínimo 12. Se eligieron 14: una de cada cuatro desde la primera y las negativas principales.

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-06-01 (columnas de perfil y cinco interruptores en `true`) | confirmada | `prisma/schema.prisma:324-335`: `avatarUrl`, `bannerUrl`, `displayName`, `profileBio @db.Text`, `location`, y los cinco `Boolean @default(true)` (`:331-335`). Escritura `update-public-profile.data.ts:28-41`. | Ninguna. |
| A-06-03 y L-06-03 (`createReviewAction` pasa `authUser.id` a un servicio que compara con `order.userId`) | confirmada (el error es real por lectura) | `create-review.action.ts:46,50`: `requireAuth` devuelve `authUser` (Supabase) y `dbUser`, y llama `createReviewService(input, authUser.id)`. `create-review.service.ts:26` compara `orderItem.order.userId !== userId`. En el esquema, `User.id` es `cuid()` (`schema.prisma:296`) y el id de Supabase es otra columna, `supabaseId @map("supabase_user_id")` (`:297`); `Order.userId` es `String?` con relación a `User.id` (`:1258,1303`). Son valores distintos, así que la comprobación falla siempre (lanza `REVIEW_PURCHASE_REQUIRED`). Además el servicio no mira el estado del pedido (`:19-33`, el comentario `:11` dice lo contrario) y el `userId` guardado en la reseña sería el de Supabase (`:39`). Grep `createReviewAction` en todo el repo: solo la acción, su barrel (`actions/index.ts:29`) y sus comentarios; sin llamadores. | Quitar «lectura, no probado» de la parte del id: es un error por esquema, falta solo la prueba de ejecución. Agregar que, de pasar, el `userId` de la reseña sería el id de Supabase y no el de `User`. Esta fila resuelve la entrada «no verificado» de la sección 6 en cuanto a la lectura. |
| A-06-04 (nadie mueve `ReviewStatus` y no hay UI; negativa) | confirmada | Grep `productReview\.(update\|updateMany\|delete\|deleteMany\|upsert)` y `ReviewStatus\|status: 'APPROVED'` en `*.ts,*.tsx,*.sql,*.json` (incluido `features`, `app`, `lib`, `supabase`): ningún `update` de `productReview`; las coincidencias son lecturas (`get-product-reviews.data.ts:23,49,57`, `get-public-activity-counts.data.ts:20`, `get-public-activity-sources.data.ts:32`), la migración que crea el enum y filas ajenas de facturación y lotes. | Ninguna. |
| A-06-06 y L-06-05 (seguir, campana oculta, rechazar borra) | confirmada | `follow-user.service.ts:25-27` (anonimizada), `:35` (`profileIsPublic ? 'ACCEPTED' : 'PENDING'`); `manage-follow-request.data.ts:24-26` (`delete` al rechazar); `edit-profile.constants.ts:4` (`SHOW_FOLLOW_REQUESTS_BELL = false`) usado en `user-profile-header.tsx:153`; `update-public-profile.data.ts:28-41` solo toca columnas de `User`, no `UserFollow`. Grep de bloqueo en `features/user-profile`, `features/likes`, `app/[locale]/u`: sin quitar seguidor ni bloquear. | Ninguna. |
| A-06-07 y A-06-08 y L-06-07 (`LikeEvent` sin lector ni purga; negativa) | confirmada | Grep `likeEvent\|like_events` en `*.ts,*.tsx,*.sql,*.json`: 4 `create` (`toggle-variant-like.data.ts:31,44`; `toggle-store-like.data.ts:24,32`) y las migraciones (`20261208120000_add_likes`); ninguna lectura, borrado ni purga. Grep `like\|follow\|review` en `vercel.json`: 0. Alta y baja en la misma transacción (`toggle-variant-like.data.ts:28-49`); el servicio no mira edad ni términos (`toggle-variant-like.service.ts:18-35`) y bloquea al dueño y empleados (`:27,31`). | Ninguna. |
| A-06-09 (qué ve cualquiera en `/u/<usuario>`) | confirmada | `app/[locale]/u/[username]/page.tsx:63-76` (metadatos con bio y avatar siempre; `noindex` solo si no hay usuario, `:56-60`), `:120,153,191-198` (privado: tarjeta, sin estadísticas), `:161,164` (contador sin mirar el interruptor). | Ninguna. |
| A-06-10 (feed con compras; POS por email) | confirmada | `get-public-activity-sources.data.ts:50-67`: `lifecycleStatus: 'COMPLETED'`, `OR` entre `STOREFRONT userId` y `POS customerEmail equals email insensitive` (`:56`), selecciona nombre de la tienda y fechas. `get-public-activity.service.ts:36-40` exige `showActivity` y `canViewProfileSectionService`. | Ninguna. |
| A-06-12 (la baja solo apaga tiendas; el perfil sigue público) | confirmada | `features/profile/services/deletion.service.ts:82-93`: solo `store.updateMany` con `storefrontEnabled: false`. Grep `profileIsPublic\|showActivity` en ese archivo: 0. `user-profile-header.tsx:51-62`: cuenta anonimizada muestra «Cuenta eliminada». | Ninguna. |
| A-06-13 (comentarios no existen; `showComments` sin efecto; negativa) | confirmada | Grep `showComments` en `app` y `features`: solo guardado (`update-public-profile.data.ts:38`, schema, tipos), valor por defecto (`public-profile.constants.ts:29`), interruptores (`edit-profile-dialog.tsx:46`, `public-profile-visibility.constants.tsx:18`) y lectura para pasarlo al diálogo (`page.tsx:176`, `profile/page.tsx:52`); ningún filtrado de contenido. Pestaña: `es.json:8617,8622` («Próximamente…»). Modelo `Comment` inexistente: coincide con el Grep del informe sobre el esquema (no repetido a fondo). | Ninguna. |
| A-06-14 (denuncia, retiro y moderación no hay; «`Store.isEnabled` solo se escribe al cerrar la tienda») | imprecisa | La parte negativa de denuncia/moderación se confirma (ver L-06-01). Pero `Store.isEnabled` también lo escribe el dueño: `features/stores/actions/update-store-general-settings.action.ts:21-32` (`isEnabled: input.isEnabled`, solo si es dueño, `:23`), además de `delete-store.data.ts:44`. Lo que sigue siendo cierto: no existe ninguna acción de Lanzate para suspender o retirar. | Corregir la frase: «`isEnabled` lo escribe el dueño desde la configuración general (`update-store-general-settings.action.ts:30`) y al cerrar la tienda (`delete-store.data.ts:44`); ninguna ruta lo hace por orden de Lanzate». |
| A-06-15 y L-06-12 (contacto: datos en la URL del mail, sin máximo) | confirmada | `ContactNotificationEmail.tsx:24-26` (base64url del objeto de respuesta en `/en/reply?data=`), `:81` (botón «Responder con template»). `contact-form.schema.ts:10`: `message` con `min(10)` y sin `max`. Categorías sin denuncia (`:6-9`). | Ninguna. |
| A-06-17 (edad y menores) | imprecisa | Misma causa que L-06-06: `callback/route.ts:262` y `private-shell.tsx:92-103` como compuertas, `age.ts:37-40`; falta en `/u`, en `createReviewAction` y en me gusta o seguir (`require-auth.ts:30-58`). Falta mencionar `issue-store-session.service.ts:116-126` (requiere `birthDate` para emitir la sesión de tienda). La cuenta de la afirmación «Grep … 25 archivos» no la repetí con exactitud: mi Grep en el mismo conjunto devolvió 30 archivos incluyendo `docs/`, `messages/` y tests, así que la cifra depende del alcance elegido. | Agregar el traspaso de sesión a la tienda como compuerta existente; cambiar «25 archivos» por la lista de archivos o indicar el alcance exacto. |
| L-06-10 y T-06-12 a T-06-15 (textos que prometen comentarios) | confirmada | `es.json:493` y `en.json:536` («Otros pueden ver tus comentarios… cuando esté disponible»), `es.json:8654` y `en.json:8654`, `es.json:8622` y `en.json:8622`, `es.json:8605` y `en.json:8605` («Compró en / Bought at»), `es.json:8711` (tarjeta privada). Interruptor `showComments` nace `true` (`schema.prisma:335`). | Ninguna. |
| L-06-11 (fila completa de la reseña al navegador y `limit` sin tope) | confirmada (solo la parte de `limit`) | `get-product-reviews.action.ts:38,41`: `limit` con valor por defecto y pasado sin tope a `getProductReviewsData`. La parte «manda la fila completa» (`get-product-reviews.data.ts:20-43`, `product-reviews.tsx`) no la abrí. | Ninguna sobre `limit`; la otra mitad queda sin verificar por mí. |
| PS-11 (campana de solicitudes oculta) | confirmada | `edit-profile.constants.ts:3-4`; `user-profile-header.tsx:153-155`; las solicitudes se siguen leyendo (`page.tsx:130-137`). | Ninguna. |

## 3. Filas «no verificado» (sección 6)

| Fila | Resultado | Evidencia propia |
|---|---|---|
| Que `createReviewAction` falle por el id | resuelta por lectura (no ejecutada) | Ver A-06-03 arriba: `User.id` y `supabaseId` son columnas distintas (`schema.prisma:296-297`) y el servicio compara con `User.id` (`create-review.service.ts:26`). Sigue sin prueba de ejecución, que está fuera de las reglas. Actualizar la fila a «confirmado por lectura de esquema». |
| Resto (datos reales de producción, base real, Vercel/Supabase, buscadores, Resend, bucket, campana en producción) | no verificado | Necesitan base real, consola o web: no resolubles desde el repo. |

## 4. Referencias normativas

La sección 5 del informe marca todas como `a confirmar` (ninguna «comprobada»), igual que la sección 4 y el criterio de terminado. No hay nada al 100% para reabrir. Confirmado.

## 5. Resumen

| Concepto | Valor |
|---|---|
| Filas elegidas | 17 (3 de la muestra al 100% + 14 del resto) |
| Confirmadas | 14 |
| Imprecisas | 3 (L-06-06, A-06-14, A-06-17) |
| Erróneas | 0 |
| % erróneas | 0% |
| % erróneas + imprecisas | 17,6% |
| Umbral | >15% erróneas o >30% erróneas+imprecisas = repetir; no se supera ninguno |
| Decisión | **aprobada con correcciones** |

Nota: L-06-06 y A-06-17 comparten la misma causa (falta mencionar la compuerta del traspaso de sesión a la tienda); contadas por separado salen 3, contadas por causa serían 2.

## 6. Correcciones para el autor

1. **L-06-06 y A-06-17 (la más importante):** agregar que `features/auth/services/issue-store-session.service.ts:116-126` exige términos y fecha de nacimiento (`needsTermsAcceptance`, `needs-terms-acceptance.ts:9-15`) antes de emitir la sesión en el dominio de una tienda, y acotar la brecha a `/u` y a las acciones llamadas con la sesión del dominio raíz. Corregir «ni en la tienda pública» y la cifra «25 archivos» (indicar alcance).
2. **A-06-14:** `Store.isEnabled` también lo escribe el dueño (`features/stores/actions/update-store-general-settings.action.ts:30`), no solo `delete-store.data.ts:44`; la conclusión (Lanzate no puede suspender desde la app) se mantiene.
3. **A-06-03 y L-06-03 y sección 6:** el error de id no es solo «lectura, no probado»: el esquema prueba que `User.id` y `supabaseId` son distintos (`schema.prisma:296-297`), y además la reseña se guardaría con el id de Supabase en `userId`. Actualizar la fila «no verificado».
4. Menor: completar la mitad «fila completa de la reseña» de L-06-11 con evidencia directa (no la abrí).

Archivo tocado: solo este.
