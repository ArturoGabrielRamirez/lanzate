# Auditoría legal completa de Lanzate: plan de trabajo

Rama `docs/legal-compliance-audit` (desde `dev` v0.116.0). Requisitos: `planning/requirements.md`. Este trabajo es **documental**: no se toca código de la aplicación, no se escribe en la base y no se publica nada en `/es/legal`. Donde el pipeline habla de "código", acá se habla de "informes y textos".

## 1. Resumen

- Se audita, en 8 áreas, qué hace la app con datos y dinero de personas y qué dicen hoy los textos legales, con evidencia `archivo:línea` sobre el código de v0.116.0.
- Cada área produce un informe en `agent-os/audits/legal-2026-12/`; después hay verificación cruzada, un consolidado con matriz «texto dice / app hace / brecha», severidad y esfuerzo.
- Se entregan textos provisorios mejorados en `agent-os/legal/propuesta-2026-12/`, una lista de requisitos legales para el diseño de los comentarios, el Registro de `agent-os/legal/06` al día (primero lo ya hecho, después una sección 15 con lo recomendado), `00` y `07` al día y un plan de ramas para corregir las brechas.
- No es asesoramiento legal: todo queda como versión provisoria sin revisión profesional, y lo que necesita criterio profesional va a una lista corta (`07`).
- No se corrigen brechas en el código: cada corrección es una rama aparte, que se aprueba después.

## 2. Estado de partida (verificado hoy)

| Qué | Dónde | Estado y qué cambia |
|---|---|---|
| Borradores completos | `agent-os/legal/01` a `05` (200, 134, 67, 111, 100 líneas) | Relevados sobre v0.108.1. **No se editan** (regla de `AGENTS.md`). Se leen y se cotejan. |
| Versiones provisorias | `agent-os/legal/provisional/01` a `03` y `README.md` | **No se editan.** Se usan de base para la propuesta nueva. |
| Insumos | `agent-os/legal/00-insumos-para-la-abogada.md` (100 líneas; §3 inventario, §5 terceros, §6 qué existe, plazos, adicionales) | Atrasado: no tiene la capa social ni lo posterior a v0.108.1. **Se actualiza en el lugar** (etapa 16, D-11), con un recuadro «Actualizado el…» arriba y sin borrar lo que la abogada ya vio. |
| Cambios propuestos y Registro | `agent-os/legal/06-propuesta-de-cambios-en-la-app.md` (tabla Registro, líneas 11 a 18, 6 filas «anotado») | El Registro es historial de cambios **ya hechos**. Etapa 15: primero se registra lo ya mergeado desde v0.108.1 que toca lo legal y no está anotado (lo realmente nuevo entre v0.109 y v0.116, en particular lo que trajo el PR #594: `StoreLike`, `LikeEvent`, me gusta por variante y el feed público con compras completadas; ver etapa 15), y las recomendaciones de la auditoría van a una sección nueva **«15. Cambios recomendados por la auditoría 2026-12»** con una sola fila del Registro que apunta a ella (D-14). |
| Preguntas para la abogada | `agent-os/legal/07-preguntas-para-la-abogada.md` (**58 preguntas, secciones A a H**: G = cookies y almacenamiento `:84`, H = versiones provisorias `:92`; la 58 está en `:94`. Verificado hoy) | **Se actualiza en el lugar** (etapa 16, D-11): estado de las 58, y preguntas nuevas **desde la 59** en las secciones nuevas **I. Capa social y contenido de usuarios** y **J. Usuarios de otros países**. No se renumera ni se reusa ninguna letra. |
| Textos en la app | `LegalContent` y `StoreLegalContent` (`prisma/schema.prisma:396`, `:409`), `features/legal/` (`accept-terms`, `publish-legal-content`), páginas `app/[locale]/(public)/terms-and-conditions`, `privacy-policy`, `cookies` | Solo lectura. Nadie publica desde acá. |
| Capa social | `UserFollow` `:1748`, `ProductLike` `:1774`, `StoreLike` `:1794`, `LikeEvent` `:1816` (sin clave foránea al usuario a propósito); `features/likes/`, `features/user-profile/`, ruta `app/[locale]/u/`. **Ya existían en v0.108.1** (verificado con `git show v0.108.1:prisma/schema.prisma`): `UserFollow` (`:1724` en aquel tag), `ProductLike` (`:1745`) y `app/[locale]/u/` (3 archivos); `00` a `06` no los mencionan (brecha para las áreas 1 y 6). **Nuevo desde v0.109 (PR #594, v0.116.0)**: `StoreLike`, `LikeEvent`, `ProductLike.variantId` (migraciones `20261208120000_add_likes` y `20261208130000_likes_per_variant`), `features/likes`, el feed público armado en el servidor (`getPublicActivityService`: reseñas aprobadas, tiendas abiertas, **compras completadas** y seguimientos aceptados), privacidad de seguidores y de «Me gusta» decidida en el servidor y el recorte de datos del usuario en la página pública (commit `173e54710`). | Entra en el área 6 y en el área 1. |
| Contenido de usuarios ya existente | `ProductReview` `:1400` (calificación, título, texto, `status` de moderación `ReviewStatus`, `onDelete: Cascade` desde `User`) | **No figura en los requisitos.** Se audita en el área 6 (ver decisión D-5). |
| Cookies | `features/global/components/cookie-banner/`, `features/global/utils/cookie-consent.ts` (claves `cookie-consent` y `cookie-preferences` en `localStorage`), `features/auth/constants/store-session.constants.ts`, `proxy.ts` | Inventario real en el área 2. |
| Baja de cuenta y retención | `UserDeletionLog` `:377` (IP y navegador), `User.deletionUserAgent` `:342`, `User.signupUserAgent` `:315`, `ActivityLog` `:427` (IP y navegador), crons de `vercel.json` (`purge-anonymized-media`, `purge-anonymized-auth-users`, `cancel-anonymized-subscriptions`) | El mecanismo real de la anonimización es `anonymize_pending_deletions()` en `supabase/migrations/add_deletion_cron.sql:88`, un job de `pg_cron` que se corre **a mano** en la consola de Supabase. La programación de producción está **comentada** (`:168-176`) y la de prueba está activa (rótulo «ACTIVE — DISABLE IN PRODUCTION» en `:181`, `cron.schedule` de prueba en `:187`). Fija `account_locked_until = now() + 7 años` (`:147`) y escribe auditoría con el `INSERT INTO "user_deletion_logs"` de `:151`. `cleanup_user_references` y `cleanup_expired_retention` **no existen**: solo son plan pendiente (`agent-os/branch-plan.md:429`, `agent-os/audits/custom-payment-methods-and-customer-accounts.md:56`). Que el job corra **en producción no se puede verificar desde el repo**: el área 1 lo marca «activo en producción: no verificado, depende de la consola de Supabase» y coteja los 7 años contra los textos. |
| Pagos y facturación | `Subscription` `:474`, `Payment` `:1170`, `Invoice` `:1197`, `OrderPayment` `:1505`, `OrderRefund` `:1557`, `OrderPaymentWebhookEvent` `:1624`, `StoreMercadoPagoConnection` `:717`, `features/billing/`, `features/marketplace/`, `app/api/mercadopago`, `app/api/billing` | Área 5. |
| IA y WhatsApp | `AiConversation` `:2161`, `AiMessage` `:2186`, `AiUsage` `:499`, `WhatsappSession` `:2208`, `WhatsappMessage` `:2232`, `features/ai-assistant/`, `features/whatsapp-bot/`, `app/api/ai`, `app/api/whatsapp` | Área 8. |
| Arrepentimiento | `WithdrawalRequest` `:2700` (con `clientIpHash`), `features/withdrawal-requests/`, `agent-os/audits/withdrawal-button.md` y `withdrawal-button-tasks.md` | Área 3. |
| Mails | `features/global/components/email-templates/` (`OrderConfirmationEmail`, `DeletionRequestedEmail`, `ContactNotificationEmail`, etc.), enviados con `resend` (`package.json:91`) | Áreas 1, 3 y 5. |
| Mails de autenticación | `supabase/email-templates/` (`confirm-signup`, `invite-user`, `magic-link`, `change-email`, `reset-password`, `reauthentication`, más `README.md`): los envía **Supabase Auth**, no Resend | Área 1 (qué datos llevan, quién los envía) y área 7. |
| Edad mínima | `User.birthDate` (`prisma/schema.prisma:307`), `features/legal/utils/age.ts`, `features/legal/constants/age.constants.ts`, test `features/legal/__tests__/accept-terms-age.test.ts`, esquema `features/legal/schemas/accept-terms.schema.ts` (v0.110.0 y v0.110.2) | Área 1 (es dato personal) y área 6 (menores). Ya anotado en 06 §12. |
| Proveedor de IA | `@ai-sdk/google` (`package.json:17`): Google Gemini | Área 8 y tabla de terceros del área 1. |
| Rutas de `app/api` sin dueño evidente | `app/api/auth/facebook` (área 7; ver fila de Facebook deshabilitado en 06), `app/api/events/[id]/flyer` (área 6: contenido que publica la tienda), `app/api/test-only/set-session` (área 7: devuelve 403 con `NODE_ENV=production`, `route.ts:9-10`; verificar que siga así) | Se asignan en el mapa de integraciones de la etapa 1. |
| Textos de la interfaz | `messages/es.json`, `messages/en.json` | Fuente de lo que la app **promete** en pantalla (checkout, avisos, cookies). |
| Plantilla de auditoría | `agent-os/audit-template.md` | Está pensada para features de código (permisos, POS, multi-sucursal). **No sirve tal cual**: se adapta (sección 5 de este spec). |
| Hoja de ruta | `agent-os/audits/launch-roadmap-2026-11.md` | R-50 (legales), R-14 (eliminar cuenta), R-05 (tarjetas del perfil público). Ver sección 12. |

Hechos que cambian el diseño del trabajo y que la auditoría debe tener presentes: la base de desarrollo es la de producción (no se corre nada contra ella; en esta auditoría **no se ejecuta ningún script ni consulta**, solo se lee); hay archivos sin seguimiento en `agent-os/legal/` (`Lanzate-borradores-legales.pdf`, `Lanzate-textos-provisorios-beta.pdf`) que **no se tocan** ni se leen como fuente (son una exportación de los md).

## 3. Entregables y estructura de archivos

```
agent-os/audits/legal-2026-12/
  README.md                          índice, versión auditada, estado de cada etapa, mapas (tablas, integraciones con crons y rutas), acceso a la web
  _plantilla-area.md                 plantilla de informe de área (sección 5)
  01-datos-personales.md
  02-cookies-y-almacenamiento.md
  03-compra-en-tienda.md
  04-terminos-titular-de-tienda.md
  05-pagos-y-facturacion.md
  06-contenido-de-usuarios-y-capa-social.md
  07-seguridad-sesiones-y-cuentas.md
  08-ia-y-whatsapp.md
  verificacion/NN-<área>-verif.md    un informe de verificación por área
  00-consolidado.md                  matriz global, severidades, esfuerzo
  99-plan-de-ramas.md                ramas propuestas (nombre, tamaño, orden)
agent-os/legal/propuesta-2026-12/
  README.md                          qué es, qué cambió respecto de provisional/, cómo se pasa a provisional/
  01-terminos-y-condiciones.md
  02-politica-de-privacidad.md
  03-politica-de-cookies.md
  04-devoluciones-por-tienda.md
  05-arrepentimiento.md
  06-requisitos-legales-para-comentarios.md
  07-textos-sueltos.md               avisos de edad, WhatsApp, IA, perfil público, etc.
```

Archivos existentes que se **editan en el lugar** (D-11): `agent-os/legal/00-insumos-para-la-abogada.md` (con recuadro «Actualizado el…», sin borrar texto previo), `06-propuesta-de-cambios-en-la-app.md` (solo filas nuevas del Registro y secciones nuevas numeradas al final, incluida la **15**), `07-preguntas-para-la-abogada.md` (estado de las 58 y preguntas nuevas desde la 59, secciones I y J). Nada más fuera de las dos carpetas nuevas y de esta carpeta de spec.

## 4. Reglas generales (valen para todos los agentes)

1. **Solo lectura del código.** Ningún agente edita archivos fuera de los de su etapa, ni corre la app, ni usa `prisma`, ni abre la base. Se lee con `Read`, `Grep`, `Glob`.
2. **Versión auditada.** Todo informe declara en el encabezado el commit y la versión (`v0.116.0` o la que tenga `dev` al empezar; se fija en la etapa 1 y no cambia en toda la auditoría, para que los informes sean comparables). Lo que llegue a `dev` después va a la sección «cambios posteriores» del consolidado.
3. **Evidencia.** Toda afirmación sobre lo que la app hace lleva `ruta:línea` (o `ruta:línea-línea`) **leída en esta sesión**. Sin evidencia, la afirmación se marca **`no verificado`** y no entra en el consolidado como hecho. Afirmaciones negativas («no existe un botón de baja») llevan además la búsqueda que se hizo (patrón de `Grep` y carpetas), porque son las que más fallan.
4. **No se confía en los informes viejos.** `00` a `07`, `agent-os/audits/*` y `refactor-log.md` son **pistas**, no evidencia: lo que dicen del código se vuelve a comprobar contra el código de hoy. Cuando un informe viejo contradice al código, gana el código y se anota la diferencia.
5. **Referencias normativas.**
   - Solo se cita una norma (ley, decreto, disposición, resolución, artículo, reglamento extranjero) si se **comprobó contra la fuente** en esta sesión (texto oficial: Boletín Oficial, InfoLEG, EUR-Lex, sitio del organismo). La cita lleva la URL y la fecha de consulta.
   - La etapa 1 deja asentado en el README si los agentes tienen acceso a la web. Si no lo tienen, toda norma queda `a confirmar` y los informes lo dicen desde el encabezado.
   - Si no se pudo consultar, se escribe `a confirmar` junto a la referencia y no se afirma contenido (plazos, montos, alcances) como cierto. Prohibido citar de memoria sin la marca.
   - Si la fuente consultada es secundaria (nota de estudio, blog), también va como `a confirmar` y se dice que la fuente es secundaria.
   - Los números de artículo que ya están en `00` a `07` y no se vuelvan a comprobar quedan `a confirmar` (el propio `00` ya los marca como respaldados o no en su tabla de plazos; se respeta esa distinción y se agrega la fecha de reconsulta cuando se logre).
6. **Leyenda.** La auditoría no es asesoramiento legal. Cada informe y cada texto propuesto lleva la leyenda: «Versión provisoria, sin revisión profesional. No es asesoramiento legal.» Los textos propuestos, además, el número de versión de la propuesta y la fecha.
7. **Alcance por países.** Cada informe de área termina con una sección «Otros países» (UE, Brasil, EE. UU. y otros que la evidencia justifique, por ejemplo si hay tiendas con dominio o moneda extranjera en el código) con qué cambia para esa área: ley aplicable, jurisdicción, transferencias internacionales, consumidor extranjero, impuestos sobre servicios digitales, representante local. Va con la regla 5. Si el código **no tiene** nada que distinga países (moneda, locale, impuestos), eso es un hallazgo en sí y se anota con evidencia.
8. **Tono.** Español rioplatense con voseo, claro, sin jerga innecesaria y **sin guion largo** (usar coma, punto, dos puntos o paréntesis). Los códigos de ítem (`L-01-03`) y los nombres de archivo van tal cual.
9. **Datos personales en los informes.** Los informes no copian datos reales de personas ni claves; citan el nombre de la columna o de la variable de entorno, nunca su valor.
10. **Sin commits de los agentes.** Los hace el coordinador (regla del pipeline), una etapa por commit, con prefijo `docs:` si el coordinador lo adopta o el que use el repo para documentación; nunca `chore`.

## 5. Formato exacto del informe de área

El archivo `_plantilla-area.md` (etapa 1) tiene esta estructura. Cada informe la respeta, en este orden y con estos títulos, aunque una sección quede en «sin hallazgos» con la búsqueda que lo respalda.

```
# Área NN: <nombre>

## Encabezado
| Campo | Valor |
| Área | NN <nombre> |
| Versión auditada | v0.116.0 (commit <hash corto>) |
| Fecha | AAAA-MM-DD |
| Auditado por | subagente <n> (ola A|B) |
| Verificado por | (se completa en la etapa 6 u 11) |
| Estado | borrador | verificado | cerrado |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

## 0. Resumen ejecutivo
(5 líneas máximo: qué se encontró, cuántas brechas por severidad, qué es lo más grave.)

## 1. Qué dicen los textos
Tabla: ID de afirmación (T-NN-xx) | texto (cita corta, sin parafrasear) | dónde (archivo y sección: 01 cl. 5.3, provisional/02 §4, messages/es.json clave) | cobertura (borrador / provisional / pantalla)

## 2. Qué hace la app
Tabla: ID (A-NN-xx) | qué hace | evidencia `ruta:línea` | estado (verificado | no verificado)
(Incluye las tablas y columnas del schema con datos personales, con `prisma/schema.prisma:línea`.)

## 3. Matriz texto dice / app hace / brecha
Tabla: ID de brecha (L-NN-xx) | texto dice (T-..) | app hace (A-..) | brecha (una frase) | severidad | esfuerzo | tipo de arreglo (texto | código | proceso | decisión del titular | abogada) | ¿entra en 06?
Una fila por cada discrepancia, **también las del tipo «el texto promete algo que la app no hace»** y las del tipo «la app hace algo que ningún texto menciona».

## 4. Otros países
Tabla: tema | qué cambia | evidencia en el código | norma (con fuente comprobada o `a confirmar`)

## 5. Referencias normativas
Tabla: norma | artículo o punto | para qué se usa | fuente consultada y fecha (o `a confirmar`)

## 6. No verificado
Lista: cada cosa que no se pudo comprobar y por qué (no se encontró, hace falta acceso a Vercel o Supabase, hace falta saber qué contrató el titular, etc.).

## 7. Para la abogada
Solo lo que necesita criterio profesional. Cada ítem: pregunta, por qué importa, ID de brecha relacionado, si ya está en 07 (número) o es nuevo.

## 8. Cambios sugeridos en la app
Tabla: cambio | archivos probables | ID de brecha | tamaño | ¿pisa zona de Horacio o compartida? (tienda pública, migraciones, permisos de empleados, `.env`)

## 9. Hallazgos para otra área
Lo que se vio de paso y es de otro informe. El agente **no lo escribe en el informe de otra área**: lo deja acá y el coordinador lo reparte en la etapa 12.

## 10. Criterio de terminado (casillas que el agente marca)
```

### 5.1 Severidad (cuatro valores, definición operativa)

| Severidad | Cuándo se asigna |
|---|---|
| **bloquea lanzar** | Hay que resolverlo antes de abrir la app a personas fuera del círculo de la beta cerrada: un texto que afirma lo contrario de lo que el sistema hace, un dato sensible expuesto o sin base visible, una obligación de información al consumidor que falta y que aplica desde el primer pedido real. |
| **bloquea cobrar** | Se puede operar sin cobrar, pero no cobrar suscripciones o comisiones hasta resolverlo (régimen impositivo, comprobante, baja de la suscripción, cláusulas de precio y comisión). |
| **corregir pronto** | Riesgo real pero acotado, con un arreglo claro; resolver en las primeras ramas después del lanzamiento. |
| **puede esperar** | Mejora, buena práctica o riesgo que crece con la escala (por ejemplo, otros países cuando todavía no hay usuarios de ahí). |

Si la severidad depende de una norma que está `a confirmar`, la fila lo dice («condicionada a confirmar la norma X») y no se presenta como firme.

Regla: la severidad la propone el agente de área y la fija el coordinador en el consolidado. Cuando hay duda entre dos valores, se pone el **más grave** y se anota la duda. La severidad es una **valoración de riesgo del proyecto, no un dictamen jurídico**, y se rotula así en el consolidado.

### 5.2 Esfuerzo

`S` (hasta medio día), `M` (1 a 2 días), `L` (3 días o más), más el tipo: **texto** (solo redacción), **código** (cambio en la app), **proceso** (algo que hace una persona: inscripción, contrato, aviso), **decisión** (la toma el titular), **abogada**. Un arreglo puede combinar tipos (por ejemplo `M código + texto`).

## 6. Las ocho áreas: preguntas, fuentes y criterio de terminado

Cada área tiene un único agente dueño de su archivo. Las preguntas de abajo son el **mínimo**: el agente agrega las que el código le sugiera. Las fuentes son por dónde empezar, no una lista cerrada: si encuentra otra tabla, acción o cron que toque el tema, la cubre. Todas las áreas leen los textos relevantes de `01` a `05`, de `provisional/` y las claves de `messages/es.json` y `messages/en.json` relacionadas.

Criterio de terminado **común** a las ocho (se verifica con `Grep` y lectura, y el agente lo marca con casillas):

- [ ] El informe sigue la plantilla: están los 11 títulos, en orden.
- [ ] Toda fila de las secciones 2 y 3 tiene `ruta:línea` o la marca `no verificado`; ninguna tiene las dos vacías.
- [ ] Toda referencia normativa de la sección 5 tiene fuente y fecha o `a confirmar`.
- [ ] Cada tabla de `prisma/schema.prisma` con datos de personas que el área toca figura en la sección 2 con su línea y su `onDelete` hacia `User` (o la razón de que no haya).
- [ ] Cada clave de `messages/` citada existe en `es.json` y en `en.json` (o se anota la que falta en una).
- [ ] La sección «Otros países» está completa.
- [ ] Las preguntas de la lista del área tienen respuesta o figuran en «No verificado» con el motivo.
- [ ] Los ítems de «Para la abogada» no repiten uno ya resuelto en 07 (se cruzó con las 58 preguntas de `07`, secciones A a H).

### Área 1. Datos personales y privacidad (`01-datos-personales.md`)

Es el área más grande (74 tablas en el mapa, baja de cuenta, terceros). Se hace en **dos pasadas secuenciales sobre el mismo archivo** (un solo archivo, un solo dueño en cada momento; D-12):

- **1a (preguntas 1, 2, 5, 7, 8 y 10 a 12):** inventario por tabla, IP y navegador, archivos, empleados, aceptación de términos, edad mínima, mails de autenticación y ubicación y teléfonos del perfil público.
- **1b (preguntas 3, 4, 6, 9 y 13):** baja y retención, terceros, derechos de las personas, AAIP y transferencias, comunicaciones comerciales.

1b empieza cuando 1a terminó y el coordinador la revisó; el informe pasa a `verificado` solo después de las dos pasadas.

Preguntas:
1. ¿Qué dato de cada tipo de persona se guarda (cuenta, comprador invitado, comprador con cuenta, empleado, cliente de la tienda, interlocutor de WhatsApp, usuario de Navi), en qué tabla y columna, con qué finalidad, quién lo ve (dueño, empleado con qué permiso, otro usuario, público) y por cuánto tiempo?
2. ¿Dónde más viven datos personales además de las tablas (archivos de Supabase Storage: fotos, banners, comprobantes de gastos, fotos enviadas a Navi; logs de Vercel; correo de Resend; Mercado Pago)?
3. ¿Qué hace la baja de cuenta de punta a punta (solicitud, gracia de 30 días, anonimización con `anonymize_pending_deletions()` de `supabase/migrations/add_deletion_cron.sql:88`, purga de media y de usuarios de autenticación, cancelación de suscripciones) y qué queda sin anonimizar (pedidos, `LikeEvent`, `ActivityLog`, `UserDeletionLog`, `ProductReview`)? ¿Qué pasa con cada `onDelete` del schema? Dejar asentado **«activo en producción: no verificado, depende de la consola de Supabase»** (la programación de producción está comentada en `:168-176` y la de prueba está activa en `:181-191`), y cotejar los **7 años** de bloqueo (`:147`) con lo que dicen `02`, `provisional/02` y los demás textos.
4. ¿Existe en la app un camino para que la persona **acceda, rectifique, exporte o suprima** sus datos, y para el comprador invitado? ¿Quién responde si el pedido es de la tienda?
5. ¿Qué IP y navegador se guardan, en cuántos lugares (`User.signupUserAgent`, `UserDeletionLog`, `ActivityLog`, `clientIpHash` en `Order` y en `WithdrawalRequest`) y con qué retención?
6. ¿Qué datos salen hacia terceros y qué dato exacto va a cada uno? Verificarlo en el código de cada integración, no en `00 §5`. Lista mínima con nombre: Supabase (base, Auth, Storage), Vercel (alojamiento, registros, BotID `botid` `package.json:51`), Resend (`package.json:91`, mails de la app), los mails de autenticación de Supabase (distintos de Resend), Mercado Pago, Google (Gemini por `@ai-sdk/google` `package.json:17`, inicio de sesión), Meta (WhatsApp Cloud API, Facebook), proveedores de búsqueda de códigos de barras (`BarcodeCache`) y de imágenes.
7. ¿Qué datos de empleados se guardan (salario, puesto, notas) y quién los ve?
8. ¿Hay aviso o consentimiento en el registro y en el checkout (leyenda de la AAIP, aceptación de versión de términos: `features/legal/services/accept-terms.service.ts`)? ¿Se registra la versión aceptada del comprador?
9. Registro de bases de datos ante la AAIP y transferencias internacionales: qué dice hoy cada texto y qué hay en el código que lo sostenga o contradiga.
10. Edad mínima: `User.birthDate` (`prisma/schema.prisma:307`) es un **dato personal**: dónde se pide, dónde se guarda, quién lo ve, cuándo se anonimiza (`add_deletion_cron.sql`), y cómo se calcula la edad (`features/legal/utils/age.ts`, test en `features/legal/__tests__/accept-terms-age.test.ts`, esquema de `accept-terms`). Cruzar con el área 6.
11. Mails de autenticación (`supabase/email-templates/`: registro, invitación, enlace mágico, cambio de email, restablecer contraseña, reautenticación): los envía Supabase Auth, no Resend. ¿Qué datos llevan, qué proveedor de correo usa Supabase en la configuración del proyecto (si no está en el repo, `no verificado`)?
12. Ubicación y teléfonos del perfil público (`/u/<usuario>`): qué columnas son, con qué privacidad por defecto y quién las ve. Se cruza con el área 6, que mira la visibilidad; este informe es dueño del dato.
13. Comunicaciones comerciales y baja de mails: ¿la app envía mails que no son transaccionales (novedades, promociones, waitlist) y hay forma de darse de baja? Qué dicen los textos.

Fuentes del código: `prisma/schema.prisma` (modelos `User` `:295`, `UserDeletionLog`, `ActivityLog`, `Order` `:1244`, `StoreEmployee`, `StoreInvitation`, `EmailChangeRequest`, `Notification`, `PublicRateLimit`, `BarcodeCache`, `AiConversation`, `WhatsappSession`); `features/profile/` (baja de cuenta), `features/auth/`, `features/legal/`, `features/employees/`, `features/activity-log/`; `app/api/profile/*`, `app/api/billing/cancel-anonymized-subscriptions`, `vercel.json` (crons); `lib/` (clientes de Supabase, correo, almacenamiento); `supabase/` y `prisma/migrations/` (donde aparezca `cleanup_user_references` o `cleanup_expired_retention`); `features/global/components/email-templates/`; `supabase/migrations/*.sql` (`add_deletion_cron.sql`, `add_otp_codes.sql`) y `supabase/email-templates/` (más su `README.md`); `features/legal/utils/age.ts`; `00 §3 y §5`, `02`, `provisional/02`. Los informes viejos son pistas (regla 4): `cleanup_user_references` y `cleanup_expired_retention` solo son plan pendiente.

Dueño de: baja de cuenta, retención y conservación de `LikeEvent` desde el punto de vista de **datos** (el área 6 lo mira desde el contenido y se remite a este informe).

### Área 2. Cookies y almacenamiento del navegador (`02-cookies-y-almacenamiento.md`)

Preguntas:
1. ¿Qué cookies pone la app (sesión de Supabase por tienda y por dominio, `lz-store-logout`, estado del inicio de sesión, idioma, BotID de Vercel, otras), con nombre, dominio, duración, `HttpOnly`/`Secure`/`SameSite` y finalidad?
2. ¿Qué se guarda en `localStorage` y `sessionStorage` (unos 40 archivos lo mencionan; se recuenta en la etapa 3, empezando por `cookie-consent`, `cookie-preferences`, preferencias de interfaz, borradores, caja sin conexión, carritos, `lz-*`)?
3. ¿Hay scripts de terceros que escriban cookies (analítica, publicidad, píxeles, Google, Meta, Mercado Pago en el checkout, Vercel Analytics o Speed Insights)? ¿Se cargan antes de que la persona elija?
4. ¿El banner condiciona algo hoy (`isCookieCategoryAllowed`) o solo guarda la elección? ¿Qué pasa si se cierra sin elegir? ¿Se puede retirar el consentimiento (`cookie-preferences-link.tsx`)?
5. ¿El banner aparece en la tienda pública y en el dominio propio de cada tienda, o solo en la plataforma? ¿La tienda publica sus propios textos de cookies?
6. ¿La Política de Cookies (`03` y `provisional/03`) lista lo que existe y solo eso? ¿Menciona Facebook, que está deshabilitado (fila del 02/12 en 06)?

Fuentes del código: `features/global/components/cookie-banner/*`, `features/global/utils/cookie-consent.ts`, `features/auth/constants/store-session.constants.ts`, `features/auth/constants/auth-redirect-hop.constants.ts`, `proxy.ts`, `instrumentation-client.ts` (BotID), `app/[locale]/layout.tsx` y los layouts de `(public)`, `s/` y `u/` (scripts y proveedores), `lib/supabase/*`, `package.json` (dependencias de analítica, solo lectura), búsqueda global de `document.cookie`, `cookies()`, `localStorage`, `sessionStorage`, `lz-`; `messages/*.json` (textos del banner).

Criterio propio: el inventario es una **tabla completa** (nombre, tipo, dueño, duración, finalidad, categoría del banner, evidencia). Un almacenamiento encontrado y no listado en la política es una fila de la matriz.

### Área 3. Compra en tienda, consumidor (`03-compra-en-tienda.md`)

Preguntas:
1. ¿Qué información previa ve el comprador antes de pagar (identidad del vendedor, domicilio, precio final con impuestos y recargos, costo de envío, medios de pago, plazos de entrega, condiciones de venta, política de devoluciones)? Qué muestra `features/storefront` y qué falta.
2. ¿Cómo se ve el precio (recargos por medio de pago: `pos-point-14-payment-surcharges`; ofertas y campañas: `SaleEvent`; cupones)? ¿El precio anterior y la duración de la oferta se muestran?
3. ¿Cómo se acepta el documento de condiciones de venta (`StoreLegalContent`, `SALES_TERMS`) y se guarda **qué versión** aceptó el comprador? ¿Qué pasa si la tienda no cargó nada (`fallbackContent` en `messages/es.json`, que según 06 §2.3 menciona una política inexistente)?
4. Botón de arrepentimiento: ¿dónde está, desde qué pantalla se llega, qué pide, qué código devuelve, en cuánto tiempo, a quién notifica, qué estado tiene y quién lo resuelve (`features/withdrawal-requests`, `WithdrawalRequest`)? Cotejar con `05` y con `agent-os/audits/withdrawal-button.md`.
5. Devoluciones, cambios y garantías: ¿qué ofrece la app (reembolsos totales y parciales, reposición de stock) y qué dicen `04` y la plantilla de tienda?
6. Comprobantes: ¿qué recibe el comprador (pantalla de seguimiento, `OrderConfirmationEmail`, ticket del POS)? ¿Qué es el comprobante interno y qué aclara?
7. Atención al cliente y datos del vendedor visibles: ¿dónde está el contacto de la tienda y el de Lanzate? ¿Hay un enlace a defensa del consumidor?
8. Mails transaccionales al comprador: cuáles son, qué datos llevan, si traen el enlace de arrepentimiento y la identificación del vendedor, si el comprador puede dejar de recibirlos.
9. Ventas con envío, retiro y entrega digital (`DigitalDownloadGrant`): qué se promete, qué plazos, qué excepciones al arrepentimiento por contenido digital.
10. Compradores extranjeros: moneda, idioma, impuestos, envíos internacionales; qué hay y qué no en el código.

Fuentes del código: `features/storefront/` (checkout, footer, header, seguimiento), `app/[locale]/s/[subdomain]/` (`checkout`, `orders`, `arrepentimiento`), `features/withdrawal-requests/`, `features/sales/` (cancelación y reembolso), `features/marketplace/` (reembolso MP), `features/stores/` (documentos legales por tienda, `store-legal-edit-form.tsx`), `prisma/schema.prisma` (`Order`, `OrderItem`, `OrderRefund`, `StoreLegalContent`, `WithdrawalRequest`, `StoreCheckoutSettings`), `features/global/components/email-templates/OrderConfirmationEmail.tsx` y los otros mails de comprador, `messages/*.json` (`storefront.*`); `04`, `05`, `01` cl. 9, 11, 20.

Es zona de Horacio (tienda pública): el informe **no propone tocarla sin marcarlo** en la columna de zona de la sección 8.

### Área 4. Titular de tienda frente a Lanzate, Términos (`04-terminos-titular-de-tienda.md`)

Preguntas:
1. ¿Qué planes, límites y precios existen en el código (`features/subscriptions/`, `features/billing/constants`, `Subscription`) y qué dicen los Términos? ¿El porcentaje de comisión del plan gratuito está en algún texto visible antes de contratar?
2. ¿Cómo se acepta el contrato (`features/legal/`, versión de términos en `User`), qué pasa cuando se publica una versión nueva y cómo se prueba qué versión aceptó cada titular y cuándo?
3. ¿Qué cambios unilaterales y qué preaviso (30 días por email y aviso en la app, según 07 pregunta 10) existen en el código? ¿Hay mecanismo de aviso masivo?
4. Baja del titular: ¿qué pasa con la tienda, los pedidos, los datos de compradores y la suscripción al cerrar la cuenta o la tienda (`app/api/stores/close-abandoned`, `StoreClosedEmail`)?
5. Contenido que publican las tiendas: ¿qué se controla (rubros prohibidos, denuncias de compradores, `ProductReview`)? ¿Hay botón «Denunciar»? (el provisional lo redacta como futuro)
6. Marcas: ¿qué uso de la marca «Lanzate» y de las marcas de terceros (Mercado Pago, Facebook, Google) hace la interfaz y qué dicen los textos?
7. ¿Qué se promete (disponibilidad, soporte, copias de seguridad) frente a lo que hay (`agent-os/audits/launch-roadmap-2026-11.md` R-02 dice que todavía no hay copias con recuperación a un punto en el tiempo)?
8. Tope de responsabilidad, jurisdicción y ley aplicable: qué dicen `01` cl. 15 y 18 y `provisional/01`; qué cambia con titulares de otros países (consumidor extranjero, ley aplicable, impuestos sobre servicios digitales, representante local).
9. ¿Qué datos de comprador maneja el titular a través de Lanzate y qué se le exige (rol de Lanzate como encargado)? Se remite al área 1 para el análisis de datos.
10. Identificación del titular de Lanzate: ¿la app muestra razón social, CUIT, domicilio y contacto en el pie y en los Términos? (provisional/README: monotributista a nombre de una persona; SAS pendiente).

Fuentes del código: `features/subscriptions/`, `features/billing/`, `features/legal/`, `features/stores/` (cierre de tienda), `features/layout/components/landing-footer.tsx` y `features/landing/components/industrial/landing-footer.tsx` (enlaces legales y datos del titular), `app/[locale]/(public)/(landing)`, `about`, `team`, `terms-and-conditions`, `signup`, `features/auth/` (casilla de aceptación), `messages/*.json`, `01`, `provisional/01`, `07 §A y B`.

### Área 5. Pagos y facturación (`05-pagos-y-facturacion.md`)

Preguntas:
1. Suscripciones: ¿cómo se contrata (`create-subscription-checkout.service.ts`), cómo se cobra (preapproval de MP), cómo se cancela (hoy no hay botón: `cancelMercadoPagoPreapproval.ts` solo lo usa `cancel-anonymized-subscriptions.service.ts`; verificarlo), qué pasa ante un pago rechazado y qué se le avisa a la persona?
2. Comisión de plataforma (`marketplace fee`): ¿cuánto, en qué planes, cómo se calcula, qué se le muestra al titular y al comprador, qué pasa con la comisión en un reembolso (07 pregunta 12) según el código de `features/marketplace/` y `process-mp-refund.action.ts`?
3. Reembolsos y contracargos: ¿qué estados y qué mails existen (`ChargebackNotificationEmail`, `BillingChargebackAlertEmail`), quién decide, qué pasa con el stock, la caja y la comisión?
4. Comprobantes: ¿qué emiten `Invoice` y `generate-invoice-pdf.service.ts` (numeración `INV-`), qué dice el PDF sobre su carácter y qué datos del titular de Lanzate y del cliente lleva? ¿Qué leyenda aclara que no es factura electrónica?
5. Estado impositivo: ¿qué dice cada texto sobre el régimen de Lanzate y sobre el IVA o el monotributo? ¿Hay algún lugar del código donde se calcule o muestre un impuesto (precio con IVA, percepciones, impuestos sobre servicios digitales a extranjeros)?
6. ¿Dónde está la conexión de cada tienda con Mercado Pago (`StoreMercadoPagoConnection`, OAuth, `refresh-tokens`) y qué datos y permisos se piden? ¿Qué pasa si se revoca?
7. Webhooks y conciliación (`OrderPaymentWebhookEvent`, `reconcile-mp-payments`): qué datos de pagadores se guardan de lo que devuelve MP, por cuánto tiempo.
8. Otros medios (efectivo, transferencia con datos bancarios de la tienda, cuenta corriente `custom-payment-methods-and-customer-accounts`): qué queda registrado y qué dice cada texto sobre quién responde.
9. Otros países: monedas, medios de pago locales, impuestos por servicios digitales, retenciones, facturación a cliente del exterior.
10. Retención contable de los comprobantes y facturas **de Lanzate** (`Invoice`, `Payment`): cuánto se conservan, qué pasa con ellos al dar de baja la cuenta del titular y cómo se concilia con el borrado de datos personales (cruzar con el área 1, que es dueña de la baja). Qué dicen los textos y qué plazo figura como respaldado.

Fuentes del código: `features/billing/*`, `features/subscriptions/*`, `features/marketplace/*`, `app/api/mercadopago`, `app/api/marketplace/mercadopago`, `app/api/billing/*`, `app/api/sales/reconcile-mp-payments`, `features/sales/` (reembolsos y cancelación), `prisma/schema.prisma` (`Subscription`, `Payment`, `Invoice`, `PlanChangeLog`, `OrderPayment`, `OrderRefund`, `OrderPaymentWebhookEvent`, `StoreMercadoPagoConnection`), `features/global/components/email-templates/` (billing y contracargo), `01` cl. 5 y 6, `04`, `00 §4`, `agent-os/audits/mp-order-refund.md`, `mp-pos-improvements.md`, `refund-polish.md`.

### Área 6. Contenido de usuarios y capa social (`06-contenido-de-usuarios-y-capa-social.md`)

Preguntas:
1. Inventario del contenido que producen las personas: me gusta (`ProductLike`, `StoreLike`), historial `LikeEvent` (append-only, sin clave foránea al usuario), seguidores (`UserFollow`, pedidos de seguimiento), perfil público (`/u/<usuario>`: nombre visible, foto, banner, biografía, ubicación, actividad), reseñas de productos (`ProductReview` con `status`), notas y mensajes (contacto, `ContactNotificationEmail`), y lo que cada tienda publica (productos, imágenes, descripciones, el flyer de campañas generado por `app/api/events/[id]/flyer/route.ts`). Cruza con el área 1: ubicación y teléfonos del perfil público (el área 1 es dueña del dato; este informe, de la visibilidad) y edad mínima / menores (`User.birthDate`).
2. Privacidad: ¿cuál es el valor por defecto (público o privado) de cada preferencia del perfil, qué ve un anónimo, qué ve un seguidor, qué se puede ocultar, cómo se bloquea o se corta un seguimiento (`features/user-profile`, `features/likes`)? ¿Qué lista de la actividad pública se arma y con qué dato?
3. Elaboración de perfiles: ¿la actividad social alimenta recomendaciones, rankings o una «reputación»? Qué hay hoy y qué se anunció (comprobar el anuncio contra el código, no contra la conversación).
4. Retención: ¿qué pasa con `LikeEvent` y con los me gusta al dar de baja la cuenta o archivar el producto? Si `LikeEvent` conserva el id de usuario sobreviviendo a la cuenta, ¿qué dato personal es, con qué base y por cuánto?
5. Edad mínima: ¿se pide o se declara en el registro (`features/auth/`, `User`)? ¿Qué pasa con menores que compran o que se registran?
6. Denuncia, retiro y moderación: ¿existe un botón de denuncia, una cola de moderación, un estado de oculto o de retirado, un mail o un contacto para avisos de contenido ilícito? (`ReviewStatus` y quién lo mueve; nada más que se encuentre.)
7. ¿Quién responde por el contenido según los textos (`01` cl. 10, 11, 20) y qué hace la app para sostener esa afirmación?
8. Comentarios futuros: **no se audita código que no existe**; se produce la lista de requisitos (entregable aparte, etapa 14) cubriendo: quién puede comentar, edición y borrado, denuncia y retiro, moderación, menores, responsabilidad, retención; y se anotan las decisiones de diseño que tienen que tomarse **antes** de escribir el modelo (por ejemplo, la forma de guardar autor y borrado, el comportamiento de `onDelete`).
9. Otros países: qué cambia para una persona de la UE o de otro país que publica o es mostrada (retiro de contenido, derecho al olvido, perfiles públicos de menores), con la regla 5.

Fuentes del código: `prisma/schema.prisma` (`UserFollow`, `ProductLike`, `StoreLike`, `LikeEvent`, `ProductReview`, `ReviewStatus`, `User` preferencias de privacidad), `features/likes/*`, `features/user-profile/*`, `features/profile/*`, `app/[locale]/u/`, `agent-os/audits/` que hablen de la capa social, specs de Horacio de la rama `refactor/style-polish` en `agent-os/specs/` (solo como pista), `messages/*.json` (textos del perfil público), `01` cl. 10, 11, 20, `02`.

Esta área es **dueña** de los requisitos de comentarios y de la lectura de la capa social; remite al área 1 para la retención de datos y al área 7 para la visibilidad frente a permisos.

### Área 7. Seguridad, sesiones y cuentas (`07-seguridad-sesiones-y-cuentas.md`)

Preguntas:
1. ¿Qué promete cada texto sobre seguridad (cifrado, contraseñas, cierre de sesiones, avisos de seguridad, deber de proteger la contraseña) y qué evidencia hay de que la app lo hace (cambio de contraseña cierra otras sesiones, `handle-change-password.action.ts`; traspaso de sesión entre tiendas, `store-session`; cierre de sesión por tienda; inicio con Google; OTP)?
2. Roles y permisos: ¿qué ve un empleado de los datos de compradores y de clientes (`StoreEmployee`, permisos `can_*`)? ¿Hay una auditoría de accesos? Cotejar con `agent-os/audits/ui-permissions-global.md` y `sales-a6-buyer-data-exposure.md` **verificando que lo allí corregido siga corregido**.
3. Cuentas: cambio de email (`EmailChangeRequest`), eliminación de cuenta, recuperación, avisos por mail, límites contra abuso (`PublicRateLimit`, BotID, límites por IP).
4. Incidentes: ¿hay en el repo un plan de respuesta, un procedimiento de aviso a personas y a la AAIP, un contacto de seguridad (`security.txt`, mail)? ¿Qué dicen los textos?
5. Copias de seguridad y retención: qué existe (hoy depende de R-02 de la hoja de ruta; verificar en la hoja y en la documentación, **no en la consola**: sin acceso a Supabase o Vercel, `no verificado`), qué prometen los textos y qué plazos de borrado de copias hay.
6. Almacenamiento de archivos: ¿buckets públicos o privados para fotos, comprobantes y descargas digitales (`app/api/storefront/downloads`, `oauth-photo`), URLs firmadas y vencimiento?
7. Secretos y variables de entorno: **solo** qué se promete que existe (por ejemplo `ORDER_IP_HASH_SECRET`, `CRON_SECRET`, `AUTH_HANDOFF_SECRET`) y si un faltante rompería una promesa; nunca se copia un valor.
8. Seguridad técnica profunda (pruebas de intrusión): fuera de alcance (requisitos §8); se revisa solo lo que los textos prometen.
9. Rutas de `app/api` sin otro dueño: `app/api/auth/facebook` (estado real frente a la fila del 02/12 de 06) y `app/api/test-only/set-session` (hoy responde 403 con `NODE_ENV=production`, `route.ts:9-10`; verificar que el guard siga y que no quede alcanzable en producción). `app/api/events/[id]/flyer` queda en el área 6.
10. Mails de autenticación (`supabase/email-templates/`) como canal de avisos de seguridad (cambio de email, restablecer contraseña, reautenticación): qué avisan y qué prometen los textos; el área 1 es dueña del dato que llevan.

Fuentes del código: `features/auth/*`, `features/access/`, `features/employees/`, `proxy.ts`, `lib/supabase/*`, `lib/prisma.ts` (solo la forma de conexión), `app/api/*` (cron y webhooks protegidos por secreto), `prisma/schema.prisma` (`StoreEmployee`, `StoreInvitation`, `EmailChangeRequest`, `PublicRateLimit`), `.env.example` (solo nombres), `vercel.json`, `app/api/auth/facebook`, `app/api/test-only/set-session`, `supabase/email-templates/`, `agent-os/audits/social-login-guard.md`, `ui-permissions-global.md`, `sales-a6-buyer-data-exposure.md`, `launch-roadmap-2026-11.md`, `01` cl. de seguridad, `02`.

### Área 8. Asistente de IA y WhatsApp (`08-ia-y-whatsapp.md`)

Preguntas:
1. ¿Qué se envía a cada proveedor de IA (modelo, ruta `app/api/ai/chat`, `features/ai-assistant/services`): mensajes, fotos, contexto de tienda, datos de compradores o de ventas, identificadores? El proveedor de la IA es **Google (Gemini) por `@ai-sdk/google`** (`package.json:17`); nombrarlo en el informe y en la tabla de terceros. **Plan contratado y uso de los datos para entrenamiento: no verificado** (no está en el repo; a confirmar con el titular). Comprobar también qué otros proveedores intervienen (`resend`, BotID de Vercel, los mails de Supabase Auth) y no mezclarlos con la IA.
2. ¿Qué se guarda (`AiConversation`, `AiMessage`, `AiUsage`, resúmenes de contexto, fotos en el almacenamiento) y por cuánto tiempo? ¿Hay purga? (`app/api/ai/evict`: verificar qué evicta.) ¿Qué pasa con las conversaciones al dar de baja la cuenta?
3. ¿Qué avisa la interfaz al usuario (que habla con una IA, que puede equivocarse, que los mensajes se procesan por un tercero)? Cotejar con `navi-bubble-lies.md` y los textos de `messages/*.json`.
4. WhatsApp: ¿qué datos del comprador que escribe se guardan (`WhatsappSession`, `WhatsappMessage`: número, texto), qué se le informa en el primer mensaje, hay consentimiento, cómo se corta (baja del bot, «STOP»), cuánto se retiene, qué pasa con el número compartido entre tiendas?
5. ¿El bot ejecuta acciones con dinero o datos (pedidos conversacionales, cambios de stock) y con qué confirmación y permisos? (Responsabilidad y errores de la IA frente a lo que dicen los Términos.)
6. Meta como encargado y como responsable: qué términos del proveedor aplican (a confirmar contra la fuente) y qué transferencias internacionales implican.
7. Menores que escriben al bot; idioma de los avisos; números de otros países.
8. Otros países: obligaciones de transparencia sobre IA y de datos para usuarios de la UE u otros (con la regla 5, todo `a confirmar` si no se leyó la fuente).

Fuentes del código: `features/ai-assistant/*`, `features/whatsapp-bot/*`, `app/api/ai/*`, `app/api/whatsapp/webhook`, `prisma/schema.prisma` (`AiConversation`, `AiMessage`, `AiUsage`, `WhatsappSession`, `WhatsappMessage`), `messages/*.json` (avisos de Navi y del bot), `lib/` (cliente de IA, `@ai-sdk/google`), `agent-os/audits/navi-bubble-lies.md`, `00 §5`, `02`, `07` preguntas 50 y 51 (WhatsApp e inteligencia artificial).

## 7. Reparto de subagentes

**Principio:** un archivo, un dueño. Ningún agente escribe en un archivo de otro. Lo que ve de otra área lo deja en su sección 9 y el coordinador lo reparte (etapa 12).

| Quién | Cuántos a la vez | Escribe solamente |
|---|---|---|
| Subagentes de área (A1 a A8) | **4 en paralelo por ola** (el A1 hace dos pasadas seguidas: 1a y 1b) | su informe `NN-<área>.md` |
| Verificadores (V1 a V8) | **4 en paralelo por ola** | `verificacion/NN-<área>-verif.md` |
| Coordinador (conversación principal) | 1 | `README.md`, `00-consolidado.md`, `99-plan-de-ramas.md`, commits y reparto de hallazgos entre áreas |
| Redactor de textos | 1 por texto, hasta 3 en paralelo | un archivo de `propuesta-2026-12/` |
| Editor de 00, 06 y 07 | 1 a la vez, **en serie** | `00`, `06`, `07` (tres archivos con un solo dueño por etapa) |

**Olas (una ola por vez; la siguiente empieza cuando termina y se confirma la anterior):**
- **Ola A:** áreas 1 (1a y 1b, en serie dentro de la ola), 2, 5 y 7 (las que más tocan la base y la autenticación, para tener el inventario de datos y sesiones antes que el resto).
- **Ola B:** áreas 3, 4, 6 y 8 (leen el inventario de la ola A: el área 6 se apoya en 1 y 7; la 3 y la 4 en 5).
- Cada agente de la ola B **recibe en su prompt los informes de la ola A ya verificados** como contexto adicional (no como evidencia: sigue la regla 4).

**Qué recibe cada subagente de área:** la carpeta del spec, `_plantilla-area.md`, las reglas generales (sección 4), su área (sección 6), la versión y el commit fijados, la lista de textos legales a cotejar y la orden de **no tocar ningún otro archivo**. Devuelve el informe más el bloque de resultado del pipeline (Resultado, Hallazgos, Preguntas, Archivos tocados).

**Si un agente se queda sin contexto:** deja el informe como `Estado: borrador` con la lista de lo que falta en «No verificado» y el coordinador lanza una segunda pasada **sobre el mismo archivo**, con las preguntas pendientes, antes de pasar a la verificación.

## 8. Verificación cruzada

Después de cada ola (etapas 6 y 11):

1. **Quién.** Un verificador distinto del autor y que **no** ve el borrador de su razonamiento, solo el informe terminado y el código.
2. **Muestra.**
   - **100%** de las brechas con severidad «bloquea lanzar» o «bloquea cobrar».
   - **25%** del resto de las filas de las secciones 2 y 3, **con un mínimo de 12 filas por área** (si el área tiene menos de 12 filas fuera del 100%, se verifican todas; si la muestra queda en menos de 12, se amplía **antes** de decidir aprobar o repetir), elegidas así: la mitad al azar (una de cada cuatro, empezando por la primera) y la otra mitad las **afirmaciones negativas** («no existe», «no se guarda», «no hay botón»), que son las más propensas a error.
   - **Toda** severidad elevada en el consolidado (`bloquea lanzar` o `bloquea cobrar`) que **no** haya pasado por una verificación de área (por ejemplo, subida de nivel por el coordinador o brecha nacida del reparto de la etapa 12) se verifica **antes de cerrar** el consolidado.
   - **Todas** las filas marcadas `no verificado` se intentan resolver una vez; si se resuelven, se actualiza la fila.
   - Referencias normativas: **100%** de las que figuran como «comprobadas» (se vuelve a abrir la fuente); las `a confirmar` no se tocan.
3. **Qué comprueba.** Abre el `archivo:línea`, lee el contexto y dice: `confirmada` (el código dice eso), `imprecisa` (el sentido es correcto pero la línea, el nombre o el alcance no) o `errónea` (el código dice otra cosa o no existe). En las negativas repite la búsqueda con otros patrones y carpetas.
4. **Qué se hace con lo encontrado.**
   - `imprecisa`: la corrige el autor (una segunda pasada con la lista de correcciones) y se re-chequea solo esa fila.
   - `errónea`: se corrige la afirmación **y** se revisan todas las que dependen de ella (misma tabla, misma función, misma conclusión) y la brecha asociada; si la brecha ya estaba en el consolidado, se reescribe. Se anota en el informe de verificación qué se corrigió.
   - **Umbral:** si más del 15% de la muestra de un área es `errónea` o más del 30% es `errónea` o `imprecisa`, se **repite el área completa** con otro agente y una muestra del 50%. Si pasa dos veces, el coordinador baja la categoría del área a «relevamiento parcial» en el consolidado y la anota como riesgo.
   - Una afirmación que el verificador no puede comprobar (sin acceso) queda `no verificado` y no baja a hecho.
5. **Informe de verificación.** Una tabla: fila verificada, resultado, evidencia propia (`archivo:línea` o búsqueda), corrección aplicada. Más un resumen: filas elegidas, cuántas de cada resultado, decisión (aprobada, aprobada con correcciones, repetir).
6. **Qué no verifica:** valoraciones de severidad (las fija el coordinador) ni la interpretación jurídica (no se hace en esta auditoría).

Además, en la etapa de consolidado se verifica la **coherencia**: dos informes que afirman cosas incompatibles sobre la misma tabla o la misma función se resuelven con un `Grep` del coordinador y se corrige el que esté mal.

## 9. Propuesta de textos (`agent-os/legal/propuesta-2026-12/`)

- **Base:** `provisional/01` a `03` como punto de partida y `04` y `05` para devoluciones y arrepentimiento. Los archivos de la propuesta son **copias con cambios**, no ediciones de los originales.
- Cada archivo empieza con: leyenda «Versión provisoria, sin revisión profesional. No es asesoramiento legal.», versión `propuesta-2026-12 v1`, fecha, y una tabla «Qué cambia respecto de provisional/» con una fila por cambio y el ID de brecha del consolidado que lo motiva (`L-NN-xx`).
- Un texto **nunca** afirma que la app hace algo que el informe de área dejó `no verificado` o como brecha abierta: si la función todavía no existe, se redacta como futuro o neutro (criterio ya usado en `provisional/README.md`).
- Las referencias normativas siguen la regla 5. En el texto que ve el público no van números de artículo que estén `a confirmar`: van en una nota para el revisor al pie del archivo, no en el cuerpo.
- **`provisional/` ya arrastra artículos en el cuerpo sin comprobar** (verificado hoy en `provisional/02`: Ley 25.326 y Decreto 1558/2001 en `:9`, artículo 12 en `:80`, artículo 328 del CCyC y «10 años» en `:86`, plazos de 10 días corridos y 5 días hábiles en `:93`, artículo 14 inciso 3 en `:101`). Regla al copiar a la propuesta: un artículo o plazo **comprobado contra la fuente** se deja (con URL y fecha en la nota al pie); si no se comprobó, **pasa a la nota para el revisor y el cuerpo queda neutro** («dentro de los plazos legales»). Cada movimiento se anota como una fila en la tabla «Qué cambia respecto de provisional/». Se revisan igual `provisional/01` y `03`.
- **Datos del titular** (CUIT, domicilio, mail personal de `provisional/README.md` y de `provisional/02`): se copian **solo** a los textos que los llevan (`propuesta-2026-12/01` y `02`). Los informes de la auditoría y el resto de la propuesta dicen «datos del titular según `provisional/README.md`» y no los repiten.
- Textos nuevos mínimos esperados: capa social y perfil público (privacidad), historial de me gusta, edad mínima, IA y WhatsApp (aviso en el primer mensaje), otros países (ley aplicable, transferencias), baja de la suscripción, contenido y denuncia, retención por tabla. La lista final sale del consolidado.
- **Nada** se carga en `/es/legal`. El `README.md` de la propuesta explica cómo se pasaría un texto aprobado a `provisional/` (copiarlo en una rama aparte, publicar a mano y re-aceptar).

## 10. Riesgos

| Riesgo | Qué puede pasar | Cómo se maneja |
|---|---|---|
| Informes atrasados respecto del código | `00` a `07` son de v0.108.1; `dev` ya está en v0.116.0 y Horacio sigue mergeando. Se audita contra algo que ya cambió. | Se fija una versión y un commit en la etapa 1. Antes del consolidado, el coordinador compara `git log` desde ese commit y los archivos tocados en las rutas auditadas; lo nuevo va al consolidado como «cambios posteriores» y se reabre el área solo si lo exige. |
| Afirmaciones sin evidencia | Un informe dice «la app hace X» de memoria o por un informe viejo. | Regla 3 y 4, casilla de terminado, verificación cruzada con las negativas incluidas, umbral de repetición. |
| Conflicto con la regla de `AGENTS.md` | Editar `01` a `05` o `provisional/`, o publicar en `/es/legal`. | Esas rutas están **fuera** de las etapas; se verifica al cierre con `git diff` contra la rama base y `git status --short` (criterio de la etapa 17). Los textos nuevos viven en `propuesta-2026-12/`. |
| Editar `00` cambia lo que ya tiene la abogada | `00` fue enviado junto con los demás (07 dice que conviene enviarlo). | Se agrega un recuadro «Actualizado el <fecha> sobre v0.116.0: qué cambió» y se **marcan** las secciones nuevas o modificadas; no se borra texto previo sin dejar la versión anterior entre notas «antes decía» (D-11). `07:4` recomienda enviar `00` con `01` a `05`: el recuadro permite que la abogada distinga lo ya visto de lo nuevo. Se avisa en el informe final. |
| Normas citadas de memoria | Un plazo o artículo equivocado en un texto. | Regla 5; la verificación revisa el 100% de las «comprobadas»; el texto público no lleva artículos sin comprobar. |
| Alcance sin plazo | Se expande sin fin. | Cada área tiene preguntas mínimas y criterio de terminado; lo que excede va a «No verificado» o a otra etapa. Una vez cerrada un área no se reabre salvo por la verificación. |
| Aparentar asesoramiento | El lector toma la matriz por dictamen. | Leyenda en cada archivo; severidad rotulada como valoración de riesgo; lista corta de «solo con abogada». |
| Datos reales en los informes | Se copia un email, un CUIT o una clave. | Regla 9; el titular de Lanzate ya figura en `provisional/README.md` y se cita como tal, sin ampliar. |
| Lectura de `.env` | Un agente abre un archivo con claves. | Solo se lee `.env.example`; **prohibido** leer `.env` o `.env.local`. |
| Datos de la base compartida | Un agente corre algo contra la base real (ya pasó). | No se ejecuta ningún script, test ni comando de Prisma en toda la auditoría (regla 1). |
| Rama de otro desarrollador | Horacio toca la tienda pública mientras se audita. | Se informa en la sección 12; esta rama solo toca documentos, no hay conflicto de código. |
| Los PDFs sin seguimiento | `Lanzate-*.pdf` en `agent-os/legal/` entran en un `git add` general. | No se tocan; el coordinador agrega solo las rutas de la auditoría (nunca `git add -A`). El control final usa `git status --short` para confirmar que los dos PDF siguen sin agregar. |

## 11. Decisiones técnicas

- ✅ **D-1. Ocho informes, un archivo por área.** Evita que dos agentes escriban el mismo archivo y facilita verificar.
- ✅ **D-2. Plantilla propia, no `audit-template.md`.** Esa plantilla es de features de código; se toma de ella el encabezado (versión, fecha, quién audita) y el estilo de tablas con estado, y se reemplaza el resto por la estructura de la sección 5. Se menciona en el README de la carpeta de la auditoría.
- ✅ **D-3. Versión congelada.** Se audita un solo commit para que lo comparable sea comparable; lo posterior va al consolidado.
- ✅ **D-4. Ninguna ejecución.** Solo lectura de archivos: coincide con la regla de la base compartida y con que no se cambia código.
- ✅ **D-5. `ProductReview` entra en el área 6.** No estaba en los requisitos, pero es contenido de usuarios con moderación y se borra en cascada con la cuenta; dejarlo afuera sería un hueco. Ya se incluyó; si el usuario no lo quiere, se saca sin cambiar el resto.
- ✅ **D-6. Propuesta separada de `provisional/`.** Decisión de Arturo del 2026-12-08.
- ✅ **D-7. Severidad la fija el coordinador, no el agente.** Para que el criterio sea uniforme entre áreas.
- ✅ **D-8. Los plazos de conservación se proponen como «a confirmar»** salvo que la fuente se haya consultado y quede asentada la URL y la fecha.
- ✅ **D-9. Los requisitos de comentarios son un documento de requisitos, no un diseño.** Se entregan como lista de decisiones y obligaciones (con fuente o `a confirmar`), sin elegir tecnología.
- ✅ **D-10. Sin ❓ abiertas.** Las respuestas de Arturo del 2026-12-08 cierran lo de producto; lo que quede como incertidumbre normativa va como `a confirmar` y a la lista de la abogada, no al usuario.
- ✅ **D-11. `00` y `07` se editan en el lugar, con recuadro «Actualizado el…» y sin borrar texto previo** (decisión del coordinador, 2026-12-08). Cumple la letra de `AGENTS.md` (no se tocan `01` a `05` ni `provisional/`) y el requisito 5.3; la alternativa (dejarlos intactos y escribir un anexo) se descartó para no tener dos versiones del inventario.
- ✅ **D-12. El área 1 se parte en 1a y 1b** (un solo archivo, dos pasadas secuenciales, sección 6). Con 74 tablas, la baja de cuenta y los terceros no cabe en una sesión; la etapa 2 se estima en 1 a 2 sesiones.
- ✅ **D-13. El orden mínimo suma el área 2** (cookies; barata) **y, si hay presupuesto, el área 8** (sección 12 y `tasks.md`).
- ✅ **D-14. La etapa 15 registra primero lo ya hecho.** El Registro de `06` es historial de cambios **hechos**, como `refactor-log.md`. Se anota lo mergeado desde v0.108.1 que toca lo legal y no está en el Registro, **solo lo realmente nuevo** (verificado con `git log --merges v0.108.1..HEAD`, `git show v0.108.1:prisma/schema.prisma` y `refactor-log.md:329`): del PR #594, `StoreLike`, `LikeEvent`, me gusta por variante, el feed público con compras completadas, la privacidad decidida en el servidor y el recorte de datos del usuario; y los candidatos a evaluar #560, #563, #590 a #592 y #591. `UserFollow`, `ProductLike` y `/u/` ya existían en v0.108.1: no son «cambio», son brecha de los textos (áreas 1 y 6). Cada fila lleva rama o PR. Lo que la auditoría **recomienda** va a la sección nueva «15. Cambios recomendados por la auditoría 2026-12» con tabla propia y una sola fila del Registro que apunta a ella; al mergear cada rama de arreglo, la fila pasa de la sección 15 al Registro.
- ✅ **D-15. Mapa de crons y rutas dentro de la tabla de integraciones.** Un solo mapa en el README de la auditoría en vez de tres.

## 12. Coordinación con la hoja de ruta

Ítems de `agent-os/audits/launch-roadmap-2026-11.md` que esta auditoría resuelve, toca o choca:

| Ítem | Relación |
|---|---|
| R-50 (legales) | **Lo alimenta**: el consolidado define qué textos hacen falta y con qué contenido; la revisión profesional sigue siendo externa. |
| R-14 (eliminar cuenta de punta a punta) | Lo **informa** (área 1): qué queda sin anonimizar. No lo implementa. |
| R-02 (copias y base de pruebas) | Lo **cita** (área 7 y 4): promesas de copias de seguridad y recuperación frente a lo que existe. |
| R-05 (tarjetas de actividad del perfil público, D4) | Lo **cruza** (área 6): qué muestra la actividad pública y con qué privacidad. |
| R-01 (secretos en Vercel) | Lo **cita** (área 7): variables que sostienen promesas (`ORDER_IP_HASH_SECRET`, `CRON_SECRET`). |

**Archivos de zonas ajenas que se modifican:** ninguno de código. Se editan solo documentos en `agent-os/legal/` (`00`, `06`, `07`, carpeta nueva) y `agent-os/audits/legal-2026-12/`. La carpeta `agent-os/legal/` es de **Arturo** según la hoja de ruta (carga masiva, legales, auditorías). Aviso a Horacio solo de cortesía: la auditoría **lee** su capa social (`features/likes`, `features/user-profile`, `app/[locale]/u/`) y la tienda pública y puede **proponer** cambios ahí; cualquier cambio posterior será una rama aparte y acordada.

**Cómo encaja con las fechas:** la beta cerrada (30 de noviembre) ya pasó y la hoja pide «legales mínimos» antes de cobrar y de abrir. Sin plazo según requisitos. Si hay que entregar algo antes de que entre todo, el **orden mínimo** es (el mismo en `tasks.md`): etapa 1 (preparación); áreas 1 (1a y 1b), 2 y 5 (etapas 2 a 4) y 3 y 4 (etapas 7 y 8) con sus verificaciones (etapas 1 a 4 y 6 parcial, más las etapas 7 y 8 con la 11 parcial; la etapa 5, área 7, queda para después); **si hay presupuesto, también el área 8** (etapa 10, con su verificación); consolidado parcial (etapa 12) con las brechas «bloquea lanzar» y «bloquea cobrar»; etapa 15 (solo la parte 1: registrar lo ya hecho) y la lista corta para la abogada (etapa 16, solo `07`). En el mínimo **la etapa 6 corre parcial** (verifica las áreas 1, 2 y 5; en el orden mínimo depende solo de las etapas 2, 3 y 4; el área 7 no se hace y sus afirmaciones quedan `no verificado`) y **la 12 corre parcial** (solo las áreas hechas). El área 2 entra porque es barata y la política de cookies es un texto que ya afirma cosas. Quedan para después las áreas 6 y 7 (y la 8 si no hubo presupuesto), los textos nuevos y el plan de ramas completo.

## 13. Fuera de alcance

- Cambiar código de la aplicación, correr tests, tocar la base o la consola de Vercel y Supabase.
- Publicar en `/es/legal`, editar `01` a `05` o `provisional/`, tocar los PDF.
- Constituir la SAS, inscribir la marca, tramitar la factura electrónica, inscribir bases ante la AAIP: se anotan como pendientes.
- Pruebas de intrusión y seguridad técnica profunda.
- Dar una opinión jurídica definitiva: la auditoría ordena los hechos y los riesgos, y deja a la abogada lo que requiere criterio profesional.
- Diseñar la función de comentarios (solo sus requisitos legales).

## Cambios por revisión 1

Resuelve `reviews/plan-review-1.md` (resultado BLOQUEADO). Cada dato corregido se verificó contra el repo antes de escribirlo.

1. **Numeración de `07` (bloqueante).** Verificado: 58 preguntas, secciones A a H (G cookies `:84`, H versiones provisorias `:92`, la 58 en `:94`). Corregido en sección 2, criterio común de la sección 6, área 1 y `tasks.md` etapa 16: preguntas nuevas desde la **59**, secciones nuevas **I. Capa social y contenido de usuarios** y **J. Usuarios de otros países**; el área 1 cruza contra las 58.
2. **Anonimización real.** Verificado en `supabase/migrations/add_deletion_cron.sql` (`:88`, `:147`, `:150`, `:168-176` comentado, `:181` activo de prueba). Corregida la fila de baja de la sección 2 y la pregunta 3 del área 1; fuentes suman `supabase/migrations/*.sql` y `supabase/email-templates/`; «activo en producción: no verificado» y cotejo de los 7 años; anotado en «No verificado» y en la prueba manual de la etapa 5 (`tasks.md`).
3. **Área 1 demasiado grande.** Partida en 1a y 1b (D-12, sección 6 y 7); etapa 2 pasa a «1 a 2 sesiones» con dueño indicado.
4. **Registro de `06`.** Verificado que el Registro tiene 6 filas y que la capa nueva llegó en el PR #594 (v0.116.0) sin fila (ver revisión 2 para el alcance exacto); edad mínima ya está en `06 §12`. D-14, fila de `06` de la sección 2 y etapa 15 reescritas: primero lo hecho, después sección 15.
5. **Proveedores sin nombre.** Verificado `@ai-sdk/google` (`package.json:17`), `resend` (`:91`), `botid` (`:51`) y los 6 mails de `supabase/email-templates/`. Nombrados en pregunta 6 del área 1, área 8 y mapa de integraciones; «plan y uso para entrenamiento: no verificado».
6. **`provisional/` con artículos sin comprobar.** Verificado en `provisional/02` (`:9`, `:80`, `:86`, `:93`, `:101`). Regla en sección 9: se deja lo comprobado, el resto pasa a la nota para el revisor con fila en la tabla de cambios; los datos del titular van solo a `propuesta/01` y `02`.
7. **Severidad condicionada y acceso a la web.** Agregado en 5.1 y en la regla 5; la etapa 1 deja asentado el acceso a la web.
8. **Huecos nombrados.** Edad mínima (`User.birthDate :307`, `features/legal/utils/age.ts`, test de `accept-terms`), mails de autenticación, rutas sin dueño (`auth/facebook` al 7, `events/[id]/flyer` al 6, `test-only/set-session` al 7, que ya responde 403 en producción), retención contable (área 5, pregunta 10), comunicaciones comerciales y ubicación y teléfonos del perfil público (área 1, preguntas 12 y 13, cruzada con el 6).
9. **Umbral de verificación.** Muestra mínima de 12 filas, ampliar antes de decidir, y verificación de toda severidad elevada antes de cerrar el consolidado (sección 8).
10. **Orden mínimo.** Suma el área 2 y, con presupuesto, el 8; etapa 6 y 12 parciales; descripción idéntica en sección 12 y en `tasks.md` (D-13).
11. **`00` y `07` en el lugar.** Opción (a) con recuadro «Actualizado el…» (D-11, sección 10).
12. **Simplicidad.** Mapa de crons y rutas dentro de la tabla de integraciones (D-15); control final con `git diff` contra la base más `git status --short` para los dos PDF (sección 10 y etapa 17).

## Cambios por revisión 2

Resuelve `reviews/plan-review-2.md` (CON OBSERVACIONES). Verificado con `git log --merges v0.108.1..HEAD`, `git show v0.108.1:prisma/schema.prisma`, `git ls-tree v0.108.1` y `refactor-log.md:329` antes de escribir.

1. **Etapa 15, sección 2 y D-14 (importante).** `UserFollow` (`:1724`), `ProductLike` (`:1745`) y `app/[locale]/u/` (3 archivos) ya estaban en v0.108.1; `features/likes`, `StoreLike`, `LikeEvent` y `ProductLike.variantId` no. El Registro lista solo lo nuevo del PR #594 (incluido el feed público con compras completadas, dato que ningún texto menciona); lo previo se anota como brecha de `00` a `06` para las áreas 1 y 6, no como cambio. Corregida la fila de capa social de la sección 2 y la tarea de `tasks.md`; D-14 mantiene su decisión, con el alcance ajustado. `planning/requirements.md:11` corregida.
2. **Candidatos nombrados.** Etapa 15: PR #560 (banner de cookies y aviso del checkout, sin fila), PR #563 (`/auth/confirm` del mail de restablecer contraseña), #590 a #592 y #591. Números confirmados con `git log --merges`. La fila «PR #587» de Facebook (`06:18`): #587 es `fix/login-redirect-param`; no se pudo confirmar el PR real con el historial. Tarea nueva: confirmar el número en GitHub y, si está mal, anotarlo como observación sin reescribir la fila.
3. **Orden mínimo.** Spec y `tasks.md` dicen lo mismo: etapas 1 a 4 y 6 parcial (más 7 y 8 con la 11 parcial); la etapa 5 queda afuera y la etapa 6 depende, en el mínimo, de 2, 3 y 4.
4. **«Verificado por».** Ahora «etapa 6 u 11».
5. **Líneas de `add_deletion_cron.sql`.** Auditoría en el `INSERT INTO "user_deletion_logs"` de `:151`; rótulo en `:181`, `cron.schedule` de prueba en `:187`; se cita `:181-191`. Confirmadas `:88`, `:147`, `:168-176`.
6. **Estimación y conteo.** Unidad definida (1 sesión = una ola de hasta 4 agentes en paralelo con su revisión) y total recalculado a partir de las filas: 14 a 19 sesiones. `localStorage`: «unos 40, se recuenta en la etapa 3» (el recuento con `grep` sin tests en `app`, `features`, `lib`, `components` y `hooks` da 37).

## Contexto agregado el 2026-12-08: la comisión del plan FREE baja de 2% a 1% (✅ decidido por Arturo, aún sin implementar)

Motivo: Mercado Pago cobra 1% por QR y cobrar 2% encima sería excesivo para el titular. Esto reemplaza la pregunta abierta de la memoria del proyecto (2% frente a 1%).

Lo que la auditoría debe tener en cuenta (verificado en el código el 2026-12-08):
- **Una sola constante manda el cobro:** `MARKETPLACE_COMMISSION_BY_PLAN` en `features/marketplace/constants/commission.constants.ts` (`FREE: 0.02`, `PRO: 0`, `ENTERPRISE: 0`); la usa `resolve-seller-checkout-credentials.service.ts` para calcular `marketplace_fee` (con `LANZATE_FEE_VAT_RATE` si Lanzate pasa a Responsable Inscripto; el comentario del servicio cita «2% nominal → 2.42% con IVA»). El comentario de la constante habla de «~5-7% en total».
- **Lo que muestra la app:** `features/marketplace/components/mercadopago-connect-card.tsx` calcula el porcentaje desde la constante (se actualiza solo), pero `messages/es.json:3597` («+2% comisión Lanzate») y `messages/en.json:3588` («+2% Lanzate fee») **tienen el 2% escrito a mano**, y puede haber más lugares (página de planes, onboarding, correos, Navi/prompts, documentación). La auditoría los busca todos (no solo en `messages/`).
- **Textos legales:** los Términos provisorios **no escriben el porcentaje** (cláusula 6.2 remite a la página de planes vigente), así que el cambio no obliga a un texto nuevo, pero sí hay que revisar la cláusula 7.2 (aviso de 30 días para cambios de comisión; pregunta 10 de `07`: si hace falta avisar cuando el cambio beneficia al usuario) y que las páginas de planes y de «Mi plan» digan lo mismo que el cobro real.
- **Qué hacer con esto:** las áreas 4 (titular frente a Lanzate) y 5 (pagos y facturación) lo tratan como dato vigente «hoy 2%, decidido bajar a 1%», listan todos los lugares donde aparece y marcan qué debe cambiar; la etapa 17 lo incluye como una rama de arreglo (`feature/commission-1-percent` o similar) con la lista de lugares, el orden (cambiar la constante, textos de la app, documentación, aviso a titulares si corresponde) y el pendiente de decidir **desde cuándo** rige para los pedidos ya creados. No se implementa en esta rama.
