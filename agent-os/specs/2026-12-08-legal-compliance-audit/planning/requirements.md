# Auditoría legal completa de Lanzate: requisitos

Rama: `docs/legal-compliance-audit` (desde `dev` v0.116.0). Decisión de Arturo del 2026-12-08 (✅): no esperar a la abogada para lo que se pueda resolver sin ella, hacer una auditoría completa sin importar cuánto tarde y seguir lanzando. Horacio acaba de mergear la capa social (me gusta, perfil público `/u/`, seguidores): la auditoría la incluye.

## 1. Objetivo
Saber, con evidencia en el código, **qué hace la app con datos y dinero de personas, qué dicen los textos legales y dónde no coinciden**, y salir con una lista de brechas priorizada y con textos provisorios mejorados. No es asesoramiento legal: todo queda como «versión provisoria, sin revisión profesional», y los puntos de alto riesgo quedan en una lista corta para la abogada.

## 2. Qué hay hoy (verificado)
- Borradores en `agent-os/legal/`: `00` insumos (inventario de datos, roles), `01` términos, `02` privacidad, `03` cookies, `04` devoluciones, `05` arrepentimiento, `06` cambios propuestos en la app (con el **Registro** de cambios «anotado»), `07` preguntas para la abogada (consolidado del 2026-11-23), y `provisional/` (términos, privacidad y cookies para la beta). Relevados sobre v0.108.1: **están atrasados** respecto de v0.116.0.
- Reglas de `AGENTS.md`: no editar `01` a `05` ni `provisional/` por cuenta propia mientras la abogada tenga esas versiones; no publicar en `/es/legal` desde código o agentes.
- Capa social (v0.116.0, Horacio; `UserFollow`, `ProductLike` y `/u/` ya existían en v0.108.1, lo nuevo del PR #594 es `StoreLike`, `LikeEvent`, me gusta por variante y el feed público con compras completadas): `ProductLike`, `StoreLike` y `LikeEvent` (historial append-only con el id de usuario **sin clave foránea a propósito**, que sobrevive a la cuenta), perfil público `/u/<usuario>` con actividad social, seguidores y siguiendo con pedidos de seguimiento y privacidad de perfil. Anunciado: comentarios de productos y tiendas.
- La plantilla de informes de auditoría es `agent-os/audit-template.md`; los informes viven en `agent-os/audits/`.

## 3. Decisiones (✅ del 2026-12-08)
- ✅ Se audita todo lo que tenemos, incluida la capa social y lo anunciado (comentarios).
- ✅ Sin plazo: se prioriza que no se escape nada. Ante la duda, se cubre a fondo todo.
- ✅ La auditoría **no cambia código de la aplicación**. Los arreglos que salgan van a ramas aparte, una por tema.

## 4. Alcance: áreas (un informe por área, con evidencia `archivo:línea`)
1. **Datos personales y privacidad.** Qué se guarda de cada persona (cuentas, compradores invitados, empleados, clientes, pedidos, Navi, WhatsApp, registros de actividad, IP y navegador), dónde (tablas, almacenamiento de archivos, proveedores), por cuánto tiempo, quién lo ve, cómo se corrige, exporta, anonimiza o elimina (baja de cuenta, `cleanup_user_references`, retención), y qué sale hacia terceros (Supabase, Mercado Pago, correo, IA, WhatsApp, Vercel). Registro de bases ante la AAIP. Transferencias internacionales.
2. **Cookies y almacenamiento del navegador.** Inventario real (cookies de sesión por tienda, `lz-*`, preferencias, `localStorage`), finalidad, duración, y si hay aviso o consentimiento donde corresponda.
3. **Compra en tienda (consumidor).** Información previa, precio final, condiciones de venta por tienda, política de devoluciones, botón de arrepentimiento, cambios y garantías, comprobantes, atención al cliente, datos del vendedor visibles, mails transaccionales.
4. **Titular de tienda frente a Lanzate (Términos).** Planes, comisión, cambios con preaviso, baja, responsabilidades, contenido que publican, uso de marcas, qué prometemos (disponibilidad, soporte), tope de responsabilidad, jurisdicción.
5. **Pagos y facturación.** Mercado Pago, suscripciones, comisiones, reembolsos y contracargos, comprobantes internos `INV-` frente a factura electrónica, estado impositivo (monotributo activo), qué dicen los textos y qué hace el sistema.
6. **Contenido de usuarios y capa social.** Me gusta, seguidores, perfil público, historial `LikeEvent`, y comentarios cuando existan: quién responde por el contenido, denuncia y retiro, moderación, edad mínima, privacidad por defecto, perfiles de actividad y futura «reputación» (elaboración de perfiles), retención del historial frente a la baja de cuenta.
7. **Seguridad, sesiones y cuentas.** Qué se promete en los textos frente a lo que existe (cierre de sesiones, traspaso de sesión por tienda, contraseñas, roles y permisos, acceso de empleados a datos de clientes), incidentes (plan de respuesta y aviso), copias de seguridad y retención.
8. **Asistente de IA y WhatsApp.** Qué datos se envían a qué proveedor, retención de conversaciones y fotos, avisos al usuario, uso de los datos para entrenar, números de comprador.

## 5. Entregables
1. `agent-os/audits/legal-2026-12/` con un informe por área (plantilla de auditoría) y `00-consolidado.md`: matriz «texto dice / app hace / brecha», con severidad (**bloquea lanzar**, **bloquea cobrar**, **corregir pronto**, **puede esperar**) y esfuerzo.
2. Propuesta de textos nuevos o ajustados en `agent-os/legal/provisional/` y en un archivo de propuesta aparte (ver pregunta 2), sin tocar `01` a `05` mientras valga la regla de `AGENTS.md`.
3. Filas nuevas en el Registro de `agent-os/legal/06` por cada cambio de la app que la auditoría recomiende, y la actualización del inventario de `00` a la versión actual.
4. Lista corta para la abogada: solo lo que necesita criterio profesional (`07` actualizado con lo nuevo y lo resuelto).
5. Plan de ramas para corregir las brechas (nombre, tamaño, orden), para aprobar después.

## 6. Método
Cada área: un subagente que lee el código y los textos, anota evidencia y escribe su informe; después una vuelta de verificación cruzada (otro revisor comprueba una muestra de afirmaciones contra el código) y la consolidación. Todo se anota con `archivo:línea`; lo que no se pudo verificar queda marcado como no verificado. Nada de afirmar normas de memoria: las referencias normativas se anotan como «a confirmar» si no se comprobaron contra la fuente.

## 7. Respuestas de Arturo (✅ del 2026-12-08, sin preguntas abiertas)
- ✅ **Temas que la abogada no maneja:** no hay una lista cerrada; ante la duda se cubre a fondo **todo**, sin dar nada por resuelto por ella.
- ✅ **Dónde viven las propuestas de texto:** carpeta nueva `agent-os/legal/propuesta-2026-12/`, sin pisar `01` a `05` ni `provisional/`. Lo que se decida publicar se pasa después a `provisional/`.
- ✅ **Comentarios:** todavía no están pensados, pero deben hacerse. Se audita la capa social que ya existe (me gusta, seguidores, perfil público, historial) y se entrega, además, una **lista de requisitos legales para el diseño de los comentarios** (quién puede comentar, edición y borrado, denuncia y retiro, moderación, menores, responsabilidad, retención).
- ✅ **Mercados:** puede haber usuarios (compradores y titulares) de otros países. La auditoría toma Argentina como base y suma, por área, qué cambia con usuarios de otros países: normas de datos de la UE y otras (por ejemplo RGPD, y las de EE. UU. o Brasil si corresponden), transferencias internacionales, ley aplicable y jurisdicción, consumidores extranjeros, impuestos sobre servicios digitales y representante local. Todo lo normativo que no se compruebe contra la fuente queda «a confirmar».

## 8. Fuera de alcance
- Cambiar código de la aplicación, o publicar textos en `/es/legal`.
- Constituir la SAS, inscribir la marca o tramitar la factura electrónica (se anotan como pendientes, no se resuelven).
- Seguridad técnica profunda (pruebas de intrusión): se revisa solo lo que los textos prometen.

## Contexto agregado el 2026-12-08: la comisión del plan FREE baja de 2% a 1% (✅ decidido por Arturo, aún sin implementar)

Motivo: Mercado Pago cobra 1% por QR y cobrar 2% encima sería excesivo para el titular. Esto reemplaza la pregunta abierta de la memoria del proyecto (2% frente a 1%).

Lo que la auditoría debe tener en cuenta (verificado en el código el 2026-12-08):
- **Una sola constante manda el cobro:** `MARKETPLACE_COMMISSION_BY_PLAN` en `features/marketplace/constants/commission.constants.ts` (`FREE: 0.02`, `PRO: 0`, `ENTERPRISE: 0`); la usa `resolve-seller-checkout-credentials.service.ts` para calcular `marketplace_fee` (con `LANZATE_FEE_VAT_RATE` si Lanzate pasa a Responsable Inscripto; el comentario del servicio cita «2% nominal → 2.42% con IVA»). El comentario de la constante habla de «~5-7% en total».
- **Lo que muestra la app:** `features/marketplace/components/mercadopago-connect-card.tsx` calcula el porcentaje desde la constante (se actualiza solo), pero `messages/es.json:3597` («+2% comisión Lanzate») y `messages/en.json:3588` («+2% Lanzate fee») **tienen el 2% escrito a mano**, y puede haber más lugares (página de planes, onboarding, correos, Navi/prompts, documentación). La auditoría los busca todos (no solo en `messages/`).
- **Textos legales:** los Términos provisorios **no escriben el porcentaje** (cláusula 6.2 remite a la página de planes vigente), así que el cambio no obliga a un texto nuevo, pero sí hay que revisar la cláusula 7.2 (aviso de 30 días para cambios de comisión; pregunta 10 de `07`: si hace falta avisar cuando el cambio beneficia al usuario) y que las páginas de planes y de «Mi plan» digan lo mismo que el cobro real.
- **Qué hacer con esto:** las áreas 4 (titular frente a Lanzate) y 5 (pagos y facturación) lo tratan como dato vigente «hoy 2%, decidido bajar a 1%», listan todos los lugares donde aparece y marcan qué debe cambiar; la etapa 17 lo incluye como una rama de arreglo (`feature/commission-1-percent` o similar) con la lista de lugares, el orden (cambiar la constante, textos de la app, documentación, aviso a titulares si corresponde) y el pendiente de decidir **desde cuándo** rige para los pedidos ya creados. No se implementa en esta rama.
