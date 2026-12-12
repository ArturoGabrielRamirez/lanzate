# Verificación V4: Área 04 Titular de tienda frente a Lanzate (Términos)

| Campo | Valor |
|---|---|
| Área | 04 Titular de tienda frente a Lanzate (Términos) |
| Informe verificado | `agent-os/audits/legal-2026-12/04-terminos-titular-de-tienda.md` |
| Versión auditada | v0.116.0 (dev c9ce2b8bf) |
| Fecha | 2026-12-12 |
| Verificador | V4 (etapa 11, ola B) |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Método: solo lectura (Read, Grep, Glob, WebFetch). Evidencia propia; las negativas se repitieron con otros patrones y carpetas. No se valoró severidad ni interpretación jurídica. Las pistas del autor no se usaron como evidencia.

## 1. Muestra al 100%: «bloquea lanzar» y «bloquea cobrar»

La sección 3 y el resumen (2 + 6) coinciden: bloquea lanzar = L-04-08, L-04-09; bloquea cobrar = L-04-01, 03, 04, 05, 13, 14.

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| L-04-08 (Lanzate no se identifica) | confirmada | Grep `CUIT\|razón social\|domicilio\|Monotribut` (insensible) en `features/landing`: sin resultados. No existe `about`/`team` con datos (solo páginas de equipo, sin esos términos). Los 36 archivos de `features/global/components/email-templates/` no traen datos del titular en `EmailFooter`/`EmailLayout` por nombre; no los abrí uno por uno. | Ninguna de fondo. Aclarar que la parte «ni los mails» se comprobó por búsqueda en landing y por listado, no leyendo cada plantilla. |
| L-04-09 (marcador `[ver punto a validar]`) | imprecisa | La línea existe: `provisional/01-terminos-y-condiciones.md:88` ("Identificarse ante sus compradores ... [ver punto a validar]."). Idéntico en el borrador `legal/01...:88`. El README dice en `provisional/README.md:3` que está «sin marcadores `[COMPLETAR]`», no que no queden marcadores de otro tipo. Además hay otro marcador visible en `provisional/03-politica-de-cookies.md:37` («[Ver punto a validar: ...]»). No pude comprobar que apunte a «una sección que ya se quitó». | Cambiar «pese a que el README dice que no quedan marcadores» por «el README solo declara sin `[COMPLETAR]`»; mencionar el marcador de `provisional/03:37` como hallazgo para el área 2; no afirmar que la sección «ya se quitó» salvo que se muestre. |
| L-04-01 (sin aviso masivo ni fecha de vigencia) | confirmada | Grep `broadcast\|announcement\|bulk\|mass.?email\|sendToAll\|newsletter\|waitlist\|sendBatch\|batch\.send` en `app features lib prisma`: 25 archivos, todos de productos, importación, archivado, empleados o hooks de Navi (misma cifra que el autor). Grep `TermsUpdated\|effectiveAt\|vigencia` sin plantilla ni campo. `vercel.json:2-10`: 7 crons, ninguno de avisos. `app/api/**/route.ts` (20 rutas): ninguna de aviso. `NotificationType` (`prisma/schema.prisma:262-293`): sin tipo de plataforma. `LegalContent` (`:396-407`): tiene `publishedAt` pero no fecha de vigencia futura. `publish-legal-content.service.ts:17-23`: sube el número y pisa. `private-shell.tsx:96-104`: bloqueo inmediato. | Ninguna. Matiz: existe `publishedAt` (fecha de publicación, no de vigencia); conviene decirlo. |
| L-04-03 (`/accept-terms` sin salida) | confirmada | `app/[locale]/(legal)/accept-terms/page.tsx:43-107`: solo texto, casilla y botón. `(legal)/layout.tsx:6-17`: solo `requireAuth` y `<main>`, sin encabezado ni cierre de sesión. `accept-terms-button.tsx:50-75`: únicamente el botón de aceptar. `messages/es.json:8491-8520`: ninguna clave de rechazo, cierre de sesión o baja. `private-shell.tsx:98-103`: redirige a `/accept-terms` antes de renderizar el resto. La prueba en vivo sigue sin hacerse (el autor ya lo declara). | Ninguna. |
| L-04-04 (comisión no visible antes de contratar) | confirmada | Glob `app/**/*{pricing,plans,precios,planes,price}*`: sin resultados; páginas públicas (`app/[locale]/(public)/**/page.tsx`): solo legales, login, signup, about, team, landing. Grep `[Cc]omisi[oó]n` en `messages/es.json`: solo `:3035-3038` (tarjeta MP), `:3597-3598`, `:4061`. `mercadopago-connect-card.tsx:115,139-159`: el porcentaje se muestra solo con `status === 'CONNECTED'`. `plan-card.tsx:54-129`: sin comisión. | Matiz para A-04-08: el POS también muestra el porcentaje (ver fila A-04-08). No cambia la brecha. |
| L-04-05 (dos tablas de tope de IA) | confirmada | `ai-assistant.constants.ts:16-20`: 20/100/1000. `check-quota.service.ts:21,31` usa `QUOTA_LIMITS`; `app/api/ai/chat/route.ts:143` y `app/api/whatsapp/webhook/route.ts:146` lo llaman. `accountLimits.constants.ts:36,47,58`: 10/200/2000; `check-ai-quota.service.ts:20-33` usa `ACCOUNT_LIMITS` en `scan-product.service.ts:15` y `ai-create-product.service.ts:17`. Ambos leen la tabla `aiUsage` / `calls_used` (`ai-assistant/data/get-ai-usage.data.ts:19-26` y `subscriptions/data/get-ai-usage.data.ts:30`). `plan-card.tsx:91-96` muestra `ACCOUNT_LIMITS`. | Agregar a la lista de usos de `QUOTA_LIMITS`: `get-quota-status.action.ts:37` y `general-settings-fetcher.tsx:30` (la pantalla de ajustes de tienda también muestra 20/100/1000). |
| L-04-13 (cerrar tienda no toca la suscripción) | imprecisa | Núcleo confirmado: `delete-store.service.ts:111-152` (transacción: `deleteStoreData`, archivar sucursales, desactivar empleados, cancelar invitaciones; luego desconectar MP): nada de suscripción. Grep de `cancelMercadoPagoPreapproval`: solo `cancel-anonymized-subscriptions.service.ts:22,35` y los utils; `vercel.json:3-4` cron 03:30 (`close-abandoned` y `cancel-anonymized-subscriptions`). `force-close-abandoned-stores.service.ts:119-130,151-169`: no bloquea por pedidos abiertos y solo `insertActivityLog`, sin mail. **Errónea la sub-afirmación sobre el mail**: `StoreClosedEmail.tsx:43-47` dice «Es una acción permanente — no existe una forma de reabrir la tienda después», o sea el mail SÍ dice que es irreversible. Lo que el mail no dice es la liberación del subdominio ni la suscripción. | Reescribir: «el mail de cierre dice que es permanente pero no menciona la suscripción que sigue cobrándose ni el subdominio; 14.1 (texto) no dice que es irreversible». Quitar «el mail ... no dice que es irreversible». |
| L-04-14 (soporte estándar y prioritario sin canal ni plazo) | confirmada | `plan-card.tsx:108-128`: «Soporte estándar» (PRO) y «Soporte prioritario» (ENTERPRISE); el contacto existe solo como formulario de la landing y `reply` para agentes (cita del autor `send-contact-message.action.ts:23`, no reabierta). Sin ningún plazo en `messages/es.json` para esas claves. | Ninguna. |

## 2. Muestra del resto de las filas de las secciones 2 y 3

Universo fuera del 100%: 28 (A-04) + 9 (L-04 restantes: 02, 06, 07, 10, 11, 12, 15, 16, 17) + 15 (2.x) + 10 (2.y) + 20 (3.1) = 82 filas; el 25% es 21. Verifiqué 21 filas (mitad una de cada cuatro desde la primera, mitad negativas con otros patrones).

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-04-01 (planes y precios) | confirmada | `planPricing.constants.ts:37-59`: 0, 10000, 25000, `ARS`, `billingFrequency: 1`. | Ninguna. |
| A-04-02 (ocho límites y valores) | confirmada | `accountLimits.constants.ts:29-60`: FREE 1/3/50/2/3/1/10/50.000; PRO 3/15/2.000/10/20/5/200/1.000.000; ENTERPRISE 10/50/20.000/50/100/20/2.000/10.000.000. | Ninguna. |
| A-04-05 («Mi plan» muestra seis de ocho) | confirmada | `plan-card.tsx:74-97`: tiendas, productos, sucursales, empleados, llamadas y tokens de IA; faltan cajas y atributos. Sin comisión, IVA ni baja en `:54-129`. | Ninguna. |
| A-04-08 (único lugar donde el titular ve el porcentaje) | imprecisa | `mercadopago-connect-card.tsx:113,142-158` correcto, pero `checkout-single-step.tsx:679-680` muestra `+{Math.round(mpFeeRate*100)}%` junto a la pestaña QR en el POS (`mpFeeRate` viene de `get-user-pos-stores.service.ts:43`). Aparece también en el momento de cobrar. | Cambiar «único lugar» por «dos lugares: la tarjeta de MP (CONNECTED) y la pestaña QR del POS, ambos con MP conectado». |
| A-04-10 (publicar pisa, sin historial) | confirmada | `publish-legal-content.service.ts:17-23` (suma 1, `updateLegalContentData`); `schema.prisma:396-407` (`docType @unique`, sin `locale`, sin `effectiveAt`). No reabrí `update-legal-content.data.ts` para ver `upsert`; el esquema `@unique` lo hace consistente. | Ninguna. |
| A-04-11 (reaceptación solo TERMS) | confirmada | `private-shell.tsx:55` (`getLegalContentService('TERMS')`), `:96-104`. | Ninguna. |
| A-04-12 (sin rechazo ni cierre de sesión) | confirmada | Ver L-04-03. | Ninguna. |
| A-04-13 (aviso masivo no existe, negativa) | confirmada | Ver L-04-01; repetido con `TermsUpdated\|effectiveAt\|vigencia` y listado de 20 rutas `app/api`. Recuento de 36 plantillas: el Glob lista 37 archivos incluyendo `constants.ts`, `index.ts`, `EmailLayout` y piezas, consistente con «36 de plantillas» solo si se excluyen piezas; sin plantilla de términos. | Precisar «36» (el Glob da 37 entradas con auxiliares) o citar el criterio de conteo. |
| A-04-14 (cierre de tienda) | confirmada | Ver L-04-13; bloqueo por pedidos abiertos `delete-store.service.ts:122-124`, turnos `:128-130`, baja pendiente `:132-134`; mail en `delete-store.action.ts:87-91`. Rango citado `:82-148` queda corto (el servicio llega a `:155`: desconexión de MP). | Corregir rango a `82-155`. |
| A-04-15 (baja de cuenta y crones) | confirmada | `vercel.json:3-6`; `force-close-abandoned-stores.service.ts:86-173`; `cancel-anonymized-subscriptions.service.ts:23-50` (rango real `24-76`, ok en sentido). Anonimización por SQL activa en producción: no verificado, el autor ya lo declara. | Ninguna. |
| A-04-16 (único camino a `cancelMercadoPagoPreapproval`, negativa) | confirmada | Grep exacto en `app features lib`: `cancel-anonymized-subscriptions.service.ts`, `utils/index.ts` y `utils/cancelMercadoPagoPreapproval.ts`; el archivo del webhook no contiene el nombre exacto. | Ninguna. |
| A-04-17 (no hay exportación de productos/pedidos/clientes, negativa) | confirmada | Grep `text/csv\|\.csv\|new Blob(` en `app features lib`: global (`download-csv-blob.ts`, `export-csv-button.tsx`), cash-registers, analytics, activity-log, product-import (`download-csv-file.ts`, plantilla de importación), más tests. Sin pedidos ni clientes. | Ninguna. |
| A-04-18 (sin denuncia ni suspensión, negativa) | confirmada | Grep `suspend\|isSuspended\|banned\|denunci\|reportStore\|reportContent\|prohibid` (insensible) en `app features lib prisma`: solo `find-store-by-mp-seller-user-id.data.ts:12` (comentario «belt-and-suspenders») y un test legal. | Ninguna. |
| A-04-20 (subdominios reservados) | confirmada | `reserved-subdomains.ts:17-56`: 40 palabras; no figuran `lanzate`, `mercadopago`, `mercadolibre`, `google`, `facebook`, `meta`, `whatsapp`. | Ninguna. |
| A-04-22 (sin identificación en pie y landing, negativa) | confirmada | Grep sin resultados en `features/landing` (ver L-04-08). Pie y `public-shell.tsx:28` no abiertos de nuevo. | Ninguna. |
| L-04-02 (no hay prueba del texto aceptado) | confirmada | `schema.prisma:302-307` (solo `termsAcceptedVersion`, `termsAcceptedAt`, `birthDate`) y `:396-407` (una fila por tipo, pisa). La parte «versión vigente al momento de la acción» (`accept-terms.action.ts:22-26`) no se reabrió. | Ninguna. |
| L-04-10 (promesas sin herramienta) | confirmada | Texto: `provisional/01` 14.2 y 20.5-20.6 existen (cláusulas 10 a 14 y 20 en `^## `); código: ver A-04-18. | Ninguna. |
| L-04-11 (subdominios con marcas) | confirmada | Ver A-04-20. | Ninguna. |
| 3.1 cuenta de cláusulas | confirmada | Grep `^## [0-9]` en `provisional/01`: 20 encabezados (1 a 20), 20 filas en 3.1. | Ninguna. |
| 3.1 cláusula 4 (4.2 cubierta y brecha L-04-05) | confirmada | A-04-05 y L-04-05 de esta verificación; 4.1 enumera cajas que «Mi plan» omite. | Ninguna. |
| 3.1 cláusula 9 (9.4 con marcador) | confirmada | Línea 88 abierta (ver L-04-09). | Ninguna. |
| 2.y pregunta 1 y 3 (comisión y aviso masivo) | confirmada | Respaldadas por L-04-04 y L-04-01 de esta verificación. | Ninguna. |

## 3. Filas «no verificado»

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| Sección 6, prueba en vivo de L-04-03 | no verificado | Solo lectura; no corrí la app. Lectura de código coincide con el autor. | Ninguna. |
| Sección 6, contenido publicado de `LegalContent`, versiones aceptadas, copias, anonimización en producción | no verificado | Requieren base o consola; fuera de alcance. | Ninguna. |
| Sección 6, período de conteo de IA (`getCurrentPeriodStart` frente a `getUtcMonthStart`) | no verificado | `check-ai-quota.service.ts:18` usa `getUtcMonthStart`; no abrí `getAiUsageData` de `ai-assistant` para comparar el período. Misma tabla `aiUsage` comprobada. | Mantener como no verificado. |

## 4. Normas «comprobadas» (sección 5)

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| Ley 24.240 art. 37, encabezado e inciso c | confirmada | WebFetch de `https://www.argentina.gob.ar/normativa/nacional/ley-24240-638/texto` (2026-12-12): encabezado «Interpretación.» + «Sin perjuicio de la validez del contrato, se tendrán por no convenidas:»; inciso c: «Las cláusulas que contengan cualquier precepto que imponga la inversión de la carga de la prueba en perjuicio del consumidor.» | Ninguna. |
| Ley 24.240 art. 40 | confirmada | Misma fuente: «Si el daño al consumidor resulta del vicio o defecto de la cosa o de la prestación del servicio responderá el productor...»; segundo párrafo: «La responsabilidad es solidaria, sin perjuicio de las acciones de repetición que corresponda.» | Ninguna. |

## Resumen

- Filas elegidas: 8 (100%) + 21 (resto) + 2 normas = 31 verificadas con resultado; 3 filas «no verificado» (sin acceso).
- Sobre las 29 filas de código y texto: confirmadas 24, imprecisas 5 (L-04-09, L-04-13, A-04-08, y matices menores que figuran como «confirmada con corrección» en A-04-13, A-04-14), erróneas 0. Contando solo las marcadas imprecisas: 3 imprecisas, 0 erróneas, resto confirmadas (26 entre las 29).
- Normas: 2 de 2 confirmadas.
- Porcentaje erróneas: 0%. Porcentaje erróneas + imprecisas: 3/29 = 10,3% (14 filas con corrección menor de rango o precisión no cambian el resultado).
- Hallazgo parcialmente erróneo dentro de una fila: la sub-afirmación de L-04-13 de que el mail de cierre no dice que es irreversible es falsa (`StoreClosedEmail.tsx:43-47`); el resto de la brecha (la suscripción sigue cobrándose) está confirmado.
- Umbral (>15% erróneas o >30% erróneas+imprecisas): no se supera.
- **Decisión: aprobada con correcciones.**

## Lista de correcciones para el autor

1. L-04-13: eliminar «el mail de cierre ... no dice que es irreversible»; el mail sí lo dice (`StoreClosedEmail.tsx:43-47`). Conservar la brecha de la suscripción y de la falta de aviso en el cierre forzado. Revisar que A-04-14 (que ya dice «Es irreversible») y la sección 8 (fila «mail de cierre con irreversibilidad») queden coherentes: esa fila de cambio sugerido ya no es necesaria.
2. A-04-08: el porcentaje de comisión también se ve en la pestaña QR del POS (`checkout-single-step.tsx:679-680`), no solo en la tarjeta de MP; ajustar «único lugar» en A-04-08, en la fila de L-04-04 y en la respuesta 1 de 2.y.
3. L-04-09: el README (`provisional/README.md:3`) dice «sin marcadores `[COMPLETAR]`», no que no queden marcadores; agregar el otro marcador `provisional/03-politica-de-cookies.md:37` como hallazgo para el área 2; no afirmar que la sección «ya se quitó» sin mostrarlo.
4. Menores: L-04-05, sumar `get-quota-status.action.ts:37` y `general-settings-fetcher.tsx:30` como usos de `QUOTA_LIMITS`; A-04-14, rango `82-155`; A-04-13, aclarar el criterio del «36» de plantillas (el listado da 37 archivos con auxiliares); L-04-01, mencionar que `LegalContent.publishedAt` existe pero no es fecha de vigencia.
