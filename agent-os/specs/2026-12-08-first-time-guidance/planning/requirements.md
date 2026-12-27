# Guía para usuarios nuevos (descubribilidad y explicación de conceptos): requisitos

Estado: **requisitos cerrados** (2026-12-12): primera entrega G1 a G4, ver §7. No hay `tasks.md` todavía, a propósito. Responsable: Arturo. Rama de desarrollo: una propia, a crear más adelante (este spec se escribió en `feature/offline-compliance` y no toca código).

Convención:
- ✅ **Decidido**: lo respondió Arturo.
- 💡 **Propuesta**: sugerencia de Claude, a confirmar en la revisión del plan.
- ❓ **Abierto**: falta una respuesta.

Vocabulario:
- **Guía**: cualquier ayuda que explica algo a un usuario nuevo. Puede ser un diálogo, un paso de un formulario, una nota fija, un aviso después de una acción, un estado vacío o un tour.
- **Primera vez**: la primera vez que *esa persona* hace *esa actividad*. Se decide por guía (ver `spec.md` §4).
- **Concepto de modelo**: algo que el usuario tiene que entender para usar bien la app y que la app no dice. Ejemplos: "una tienda trae una sucursal principal", "un producto se vende por variantes".

---

## 1. El problema

✅ Un usuario nuevo tiene que **deducir solo** cómo funciona la app. Los tres ejemplos que dio Arturo:

1. **Después de crear la cuenta y entrar al dashboard**, lo más llamativo para hacer es crear una tienda, pero nada se lo dice con claridad.
2. **Al crear una tienda**, ni antes ni después se aclara que viene con una **sucursal base**.
3. **Al crear un producto**, ni antes ni después se aclara que el producto es la entidad base y que lo **vendible es la variante**, no el producto.

✅ El objetivo es **encontrar oportunidades donde la app podría ser más demostrativa y explicativa** de lo que se va a hacer, pensando en quien lo hace por primera vez. Para cada caso hay que decidir si la explicación se conserva **siempre** o **solo la primera vez**.

## 2. Qué se verificó en el código (2026-12-08)

Se leyó el código; **no se probó la app en un navegador**. Lo que dependa de cómo se ve o se siente queda marcado "a verificar" en el catálogo.

| Tema | Qué hay hoy | Dónde |
|---|---|---|
| Tour del dashboard | NextStep, 5 pasos en escritorio (intro, crear tienda, Navi, nueva venta, atajos) y 4 en móvil. Arranca solo en `/dashboard` si la cuenta **no tiene tienda** y no está marcado como completado | `features/onboarding/constants/build-onboarding-steps.ts`, `components/onboarding-auto-start.tsx` |
| Tour de operaciones | 5 pasos (sucursales, empleados, productos, órdenes, configuración). Arranca una vez por usuario la primera vez que entra a `/operations` | `features/onboarding/components/operations-onboarding-auto-start.tsx` |
| Marca de "ya lo vio" | Solo `localStorage`, por usuario y por tour (`onboarding-tour-completed-{tour}-{userId}`). Cambia de navegador o dispositivo y se repite | `features/onboarding/utils/onboarding-storage.ts` |
| Repetir el tour | Existe "Repetir recorrido" en el menú del avatar | `features/layout/components/user-avatar-menu.tsx:128` |
| Botón de crear la primera tienda | `FirstStoreCTA`: una card con **opacidad 50% hasta el hover** | `features/stores/components/first-store-cta.tsx` |
| Consejos del dashboard | `DashboardQuickTips`: decorativo, **solo se ve desde `md`** (`hidden md:block`), sin acciones | `features/dashboard/components/dashboard-quick-tips.tsx` |
| Modo Vender / Comprar | Interruptor sin explicación. "Comprar" muestra "Comprar próximamente" | `features/dashboard/components/dashboard-mode-toggle.tsx`, `dashboard-buying-placeholder.tsx` |
| Formulario de crear tienda | 5 pasos: Info básica, Imágenes, Contacto, Entrega, Ajustes. Dice "sucursal principal" recién en el paso Entrega y sin definirla | `features/stores/components/create-store-form/` |
| Qué crea el servicio | La tienda, una **sucursal principal con el mismo nombre que la tienda** (`isMain: true`) y una **"Caja principal"**, todo en una transacción. Nada de esto se le cuenta al usuario | `features/stores/services/create-store.service.ts:101-130` |
| Texto muerto | La clave `store.create.form.fields.branchSetupHint` ("Podés configurar la dirección y horarios de tu sucursal principal más tarde…") **no se usa en ningún `.ts` ni `.tsx`** | `messages/es.json` |
| Después de crear la tienda | Toast "Tienda creada exitosamente", pantalla de "Redirigiendo a tu tienda…" con spinner, y el dueño termina en `/operations` (con el tour de operaciones y el checklist de la sucursal) | `create-store-form-content.tsx:115-119`, `app/.../stores/[subdomain]/page.tsx` |
| Checklist de la sucursal | `BranchSetupChecklist`: tarjetas descartables por sucursal (contacto, dirección, horarios, imágenes) y un aviso **no descartable** si falta un medio de pago. Primer lugar donde aparece "tu sucursal principal" | `features/stores/components/branch-setup-checklist.tsx` |
| Crear producto | Primero un diálogo para elegir método (código de barras, escanear, IA, manual), después 4 pasos: Información básica, Imágenes, Opciones y variantes, Configuraciones | `features/products/components/create-form/` |
| Producto simple vs variantes | El paso 3 ofrece "Producto simple / Con variantes" con ejemplos. Un producto simple **crea una variante implícita oculta**. No dice qué es el producto y qué es la variante, ni que lo que se vende, se cobra y se cuenta en stock es la variante | `steps/options-variants-step.tsx`, `utils/map-form-state-to-action-input.ts:29,59,115` |
| Aviso de duplicado | En el paso 1, **solo si el nombre ya existe**, sugiere usar variantes | `products.create.steps.basicInfo.duplicateNoticeHint` |
| Guía en la tienda | `/stores/{sub}/guide`: preguntas y respuestas por tema, con botón "Preguntale a Navi". Está en el menú "Ayuda & Recursos" | `features/guide/` |
| Docs | `/stores/{sub}/docs` y `/profile/docs` muestran "próximamente" | `StoreComingSoon` |
| Cajas | Liberadas para todas las tiendas (`CASH_REGISTERS_RELEASED = true`). "Abrir caja" dice "Contá el efectivo…", sin explicar qué es una caja ni un turno | `features/cash-registers/constants/cash-registers-release.constants.ts:17` |
| Estados vacíos | Hay un componente global (`features/global/components/empty-state/`) y varios estados con texto propio. Algunos explican y piden una acción; otros solo dicen "no hay" | ver `spec.md` §5.4 |
| Idiomas | `messages/es.json` y `messages/en.json` | `messages/` |

## 3. Decisiones

- ✅ **Alcance: auditoría completa primero.** El entregable principal es un **catálogo de oportunidades** en toda la app, no solo los tres casos. Los tres ejemplos de Arturo son los primeros ítems del catálogo y los que tienen diseño más detallado.
- ✅ **Persistencia de "ya lo vio": `localStorage`, como hoy.** Sin tabla nueva ni migración (además Prisma está congelado en 7.2.0, ver `AGENTS.md`). Consecuencia aceptada: en otro navegador o dispositivo una guía de "primera vez" puede volver a aparecer.
- ✅ **Formato: se decide caso por caso.** El spec compara las opciones para cada caso y recomienda una. No hay un formato único impuesto.
- ✅ **Cuándo se muestra: caso por caso**, "siempre" o "solo la primera vez", según el concepto (ver `spec.md` §4).
- ✅ **Entregable de esta etapa:** `planning/requirements.md` y `spec.md`. **Sin `tasks.md`** y **sin commit**: el plan de tareas se arma después, con el flujo de agentes, en la rama de desarrollo.
- ✅ **Se reutiliza lo que ya existe** antes de inventar mecanismos: el tour (NextStep), `onboarding-storage.ts`, la guía de `/guide`, `BranchSetupChecklist`, el menú "Repetir recorrido".

## 4. Requisitos funcionales

1. **RF-1.** El spec contiene un **catálogo** de momentos de la app donde un usuario nuevo puede perderse: qué se ve hoy, qué falta, qué formatos son posibles, cuál se recomienda, con qué frecuencia y con qué prioridad.
2. **RF-2.** Los **tres casos de Arturo** tienen diseño propio: opciones comparadas, recomendación, texto de ejemplo y regla de frecuencia.
3. **RF-3.** El spec define una **regla de "primera vez"** reutilizable, que combina datos reales (por ejemplo "la cuenta no tiene ninguna tienda") con la marca local de "ya lo vio".
4. **RF-4.** El spec lista los **mecanismos disponibles** (diálogo de bienvenida, tour, paso informativo, nota fija, aviso posterior, estado vacío, checklist, ayuda a pedido) y **cuándo conviene cada uno**.
5. **RF-5.** El spec propone un **orden de entrega** por etapas, sin armar todavía las tareas.

## 5. Requisitos no funcionales (propuestas para el diseño)

💡 Para revisar con el plan:
1. **Nunca bloquear.** Toda guía se cierra con Esc, con un botón y sin consecuencias. Nunca aparece sobre un formulario a medio completar.
2. **Una cosa a la vez.** Dos superposiciones (diálogo y tour, por ejemplo) no se apilan: se encolan.
3. **Funciona sin red.** Ninguna guía depende de una llamada al servidor para mostrarse (la rama actual es de compatibilidad offline). El dato "la cuenta no tiene tienda" ya viene en la página.
4. **Texto en `es` y `en`**, voseo rioplatense en `es`, frases cortas con un ejemplo concreto.
5. **Componentes globales y poco CSS propio** (`agent-os/refactor-log.md` y la preferencia ya guardada): diálogos, `Item`, badges y estados vacíos globales; nada de `<button>` a mano.
6. **Accesible:** foco atrapado en los diálogos, uso con teclado, movimiento reducido respetado, sin chocar con los atajos de teclado existentes.
7. **La tienda pública es otra cosa.** Si algún ítem toca `features/storefront` o `app/[locale]/s/`, se usan solo los componentes `Storefront*` (regla de `AGENTS.md`).

## 6. Fuera de alcance

- Guardar "ya lo vio" en la base o sincronizarlo entre dispositivos (decidido: no).
- Analítica de uso de las guías (❓ ver §7).
- Videos, ilustraciones pesadas o contenido nuevo para la landing y el marketing.
- Rehacer el tour completo: se ajusta, no se reemplaza (❓ ver §7, pregunta 1).
- Onboarding del **comprador** en la tienda pública, salvo que se decida sumarlo después.
- Llenar las páginas "Docs" (hoy "próximamente"); sí se discute qué hacer con ellas (§7, pregunta 5).

## 7. Decisiones de la revisión (2026-12-12, Horacio)

Se confirmaron las recomendaciones del spec. Rama: `feature/first-time-guidance`.

1. ✅ **Tour partido.** Antes de tener tienda quedan solo el diálogo de bienvenida y el hero con botón destacado. Los pasos de Navi, "Nueva venta" y atajos pasan a mostrarse cuando ya hay una tienda. *(Reinterpretado por la decisión 12 / D1: se muestran solos solo a cuentas de menos de 14 días con tienda propia; ver abajo.)*
2. ✅ **Primera entrega: G1, G2, G3 y G4** (G7 va dentro de la pantalla de "tienda lista" de G2). Los ítems B y C quedan para después, de a uno.
3. ✅ **Modo Comprar:** fuera de esta entrega.
4. ✅ **Empleados invitados:** fuera de esta entrega.
5. ✅ **Páginas Docs "próximamente":** fuera de esta entrega.
6. ✅ **Cómo saber si funcionó:** prueba manual con cuenta nueva y con cuenta con datos; sin analítica.
7. ✅ **Repetir guías:** cada guía se repite desde su propio lugar (el "?" de la nota fija); el detalle se cierra en el plan.
8. ✅ **G1, diálogo de bienvenida:** se marca como visto **al cerrarlo**, no al mostrarlo.
9. ✅ **G2, pantalla "tienda lista":** **no** redirige sola; espera un clic en «Ir a mi tienda».
10. ✅ **G3:** se implementan B + C + D + E juntas (diagrama como un único componente reutilizable); A descartada.
11. 💡 **Legal:** la marca en `localStorage` cuenta como almacenamiento del navegador. El plan debe incluir la fila en `agent-os/legal/06` (estado «anotado»), sin tocar `01` a `05`.

### Decisiones de la revisión del plan (2026-12-12, usuario)

Cierran las cuatro preguntas que dejó la vuelta 1 de revisión del plan (`reviews/plan-review-1.md`).

12. ✅ **D1, cuándo arranca solo el tour de Navi, Nueva venta y atajos:** solo en cuentas **de menos de 14 días, con tienda propia y sin la marca del tour**. **Esto reinterpreta el punto 1 de arriba:** allí se decía que los pasos "pasan a mostrarse cuando ya hay una tienda"; con D1 se muestran solos únicamente a esas cuentas recientes. Una cuenta vieja con tienda no los ve sola (los alcanza por «Repetir recorrido»). Vale la regla "dato + marca", sin base de datos.
13. ✅ **D2, tarjeta de G3-B en el botón de la barra de la tienda:** **no**. No se toca `getStoreLayoutDataAction` ni `store-header-toolbar`. La tarjeta aparece desde la lista de productos, el estado vacío y la tarjeta de G4.
14. ✅ **D3, cómo llegar al banner de G3-D:** el toast del **primer producto** lleva una acción «Ver producto» que abre su detalle.
15. ✅ **D4, volver a ver la pantalla "tienda lista":** **no** hay forma de volver a verla. La información queda en el "?" del paso 1 y en el checklist de la sucursal.

### Decisión nueva (2026-12-12, Horacio, tras la prueba manual de las etapas 2A a 4)

16. ✅ **Etapa 3b: bienvenida más general y diálogo previo a crear la tienda.** Cambia G1 y G2 (no reabre D1 a D4):
    - **Bienvenida (G1):** el diálogo cuenta qué es Lanzate, no los detalles de la tienda. Los tres puntos pasan a ser generales: «Una tienda online para tus clientes», «Un lugar para vender en el mostrador» y «Todo tu negocio ordenado en un solo panel» (título corto y una frase de apoyo cada uno; es y en).
    - **Diálogo nuevo antes de crear la tienda (G2):** mismo patrón y mismas reglas que el primer diálogo de «Crear producto» (G3-B). Aparece al abrir el formulario de crear tienda, desde cualquier botón, solo si la cuenta no tiene tienda propia, la marca no está puesta y no hay un borrador empezado. «Crear mi tienda» cierra la guía y abre el formulario; «Ahora no», Esc, X y clic afuera solo cierran. La marca se escribe al cerrar de cualquier forma. No pasa por el gestor de guías. Orden de una cuenta nueva: bienvenida → diálogo de la tienda → formulario → «Tu tienda está lista». Quien ya tiene una tienda no lo ve.
    - **Contenido del diálogo nuevo:** describe solo tienda → sucursal → caja, con una frase por elemento y esquinas rectas; la caja se presenta como opcional (en el código, el modo de cajas arranca en «Sin cajas»: se vende sin abrir turno).
    - **Diagrama:** el de la variante `storeBranch` (nota del paso 1 y su «?») pasa a la misma jerarquía tienda → sucursal → caja, con la caja opcional. El diálogo nuevo y el «?» usan el mismo componente.

Sin ❓ abiertos para la primera entrega.
