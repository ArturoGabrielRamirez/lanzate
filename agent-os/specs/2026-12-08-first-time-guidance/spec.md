# Guía para usuarios nuevos: catálogo de oportunidades y diseño de los tres casos

Estado: **borrador para revisión** (2026-12-08). Requisitos: `planning/requirements.md`. Todavía no hay `tasks.md` ni revisiones del plan. Responsable: Arturo.

Convención: ✅ decidido, 💡 propuesta, ❓ abierto. "A verificar" = lo que se dedujo del código y hay que mirar en el navegador con una cuenta nueva antes de diseñar.

---

## 1. Resumen

- **Qué es:** una auditoría de los momentos donde un usuario nuevo tiene que deducir cómo funciona la app, más el diseño de las ayudas para los tres casos que pidió Arturo: bienvenida en el dashboard, "la tienda trae una sucursal" y "el producto se vende por variantes".
- **Qué se propone:** en vez de un formato único, un **menú de ocho mecanismos** (§3) y una **regla de primera vez** (§4) que se aplican caso por caso (§5).
- **Idea central:** separar **dos tipos de explicación**.
  - **Conceptos de modelo** (sucursal principal, producto vs variante, caja y turno): se explican **una vez con énfasis** (primera vez) y quedan **siempre disponibles en pequeño** (una nota fija o un "¿qué es esto?").
  - **Próximos pasos** ("ahora creá tu primer producto"): se muestran **mientras falte hacerlo**, y desaparecen solas cuando hay datos. No necesitan marca guardada.
- **Sin migración, sin servidor nuevo.** La marca "ya lo vio" sigue en `localStorage` (decidido).
- **No se construye en este spec:** nada de código. Solo el catálogo y el diseño.

## 2. Estado de partida

Ver la tabla de `planning/requirements.md` §2. Los puntos que más condicionan el diseño:

1. **Ya hay un tour** y una marca de completado. Hay que **extenderlos**, no duplicarlos.
2. **El dashboard sin tienda** tiene el botón destacado solo por un tooltip descartable; la card está al 50% de opacidad hasta el hover.
3. **El servicio de crear tienda crea tres cosas** (tienda, sucursal principal con el nombre de la tienda, caja principal) y **el usuario no se entera de ninguna aparte de la tienda**.
4. **El producto simple crea una variante oculta.** Es justamente lo que hace que el modelo "el producto es el paraguas y la variante es lo que se vende" sea invisible para quien carga un producto simple.
5. **Hay copy bueno pero mal ubicado:** el paso 3 del producto ya explica cuándo usar variantes (`pickHint`, `optionsHint`), pero llega después de cargar nombre e imágenes; y el texto de la sucursal para el formulario de la tienda (`branchSetupHint`) existe y **no se usa**.
6. **Los datos para decidir "primera vez" ya llegan a las páginas:** `productCount` y `branchCount` en `getStoreDetailAction`, y la cantidad de tiendas en el dashboard. No hace falta una consulta nueva para la mayoría.

## 3. Mecanismos disponibles

| ID | Mecanismo | Cuándo conviene | Cuándo no | Frecuencia típica | Ya existe |
|---|---|---|---|---|---|
| M1 | **Diálogo de bienvenida** (1 a 3 pantallas, con un botón de acción al final) | Antes de una actividad nueva y grande. Cuando hay que contar *qué se va a hacer* | Si interrumpe una tarea en curso. Más de 3 pantallas | Primera vez | No (hay diálogos globales) |
| M2 | **Tour con anclas** (NextStep) | Mostrar *dónde está* algo en una pantalla con muchos elementos | Explicar un concepto abstracto; pantallas con pocos elementos | Primera vez | Sí |
| M3 | **Paso informativo dentro de un formulario** | Cuando el concepto cambia lo que el usuario va a escribir y el formulario ya es largo en pasos | Formularios de 4+ pasos (se alarga más) | Primera vez | No |
| M4 | **Nota fija inline** (texto corto junto al campo o al título del paso, o un "¿qué es esto?") | Conceptos que conviene tener a mano siempre. Cuesta poco | Si el texto pasa de 2 líneas | **Siempre** | Parcial (tooltips y `hint`) |
| M5 | **Aviso posterior** (pantalla de "listo", toast, banner en la página nueva) | Contar *qué se creó* y *qué sigue*. Es el momento en que el usuario más atiende | Repetirlo en cada alta | Primera vez completo; después, una línea | Parcial (toast y spinner) |
| M6 | **Estado vacío que explica** (qué es esto, para qué sirve, primer paso, botón) | Listas que arrancan vacías | Listas que nunca están vacías | Mientras esté vacío | Sí, desparejo |
| M7 | **Checklist de próximos pasos** | Varias tareas independientes para dejar la tienda lista | Una sola tarea (usar M6) | Hasta completar o descartar | Sí (solo sucursal) |
| M8 | **Ayuda a pedido** (enlace a `/guide`, "Preguntale a Navi", "Repetir recorrido") | Todo lo demás: sirve de red de seguridad | Reemplazar a los anteriores: nadie la busca si no sabe que existe | Siempre | Sí |

💡 **Regla de elección:** si es un *concepto* → M4 siempre + M1 o M5 la primera vez. Si es un *próximo paso* → M6 o M7, sin marca guardada. Si es *dónde está algo* → M2.

## 4. Cuándo se muestra: regla de "primera vez"

💡 Cada guía de "primera vez" necesita **las dos condiciones**:

1. **Elegible por datos** (viene del servidor, ya en la página). Ejemplos: "la cuenta tiene 0 tiendas", "la tienda tiene 0 productos".
2. **No descartada en este navegador** (`localStorage`).

Efecto: en un dispositivo nuevo, una persona **con cuenta vieja y datos** no ve de nuevo la bienvenida (los datos dicen que ya no es nueva). Eso compensa la decisión de no guardar la marca en la base.

Detalles propuestos:
- **Marca:** se reutiliza `isOnboardingCompleted` / `markOnboardingCompleted` con un identificador por guía (`guide-<id>`), así comparte formato con el tour (`onboarding-tour-completed-guide-<id>-<userId>`).
- **Aparece una sola vez por navegador** aunque la persona cierre la pestaña sin tocar nada: se marca al **mostrarla**, no al terminarla (como el tour de operaciones). ❓ Para M1 de G1 conviene marcar al **cerrar**, no al mostrar, para no perder la bienvenida por un refresco. A decidir en el plan.
- **Hidratación:** `localStorage` no se lee en el servidor, así que las guías no se dibujan hasta montar el cliente (el mismo patrón que `OnboardingAutoStart`).
- **Una por vez:** un pequeño gestor decide cuál se muestra si dos son elegibles a la vez (por ejemplo diálogo de bienvenida y tour del dashboard). Prioridad: M1, luego M2.
- **Repetir:** cada guía tiene su entrada para volver a verla (el "?" de la nota fija o un ítem de "Repetir recorrido"). ❓ Pregunta 7 de los requisitos.
- **Sin red:** nada de esto llama al servidor. 💡 Cuando la app está sin conexión (ver `agent-os/specs/2026-12-05-offline-pwa-compliance/`) las guías deberían mostrarse igual en las páginas que se ven desde la copia guardada. A comprobar cuando esa rama esté en `main`.
- **Qué pasa con las pantallas de solo lectura sin red:** una guía **con botón que crea algo** (por ejemplo "Crear mi tienda") hereda el estado deshabilitado de ese botón en modo sin conexión.

## 5. Catálogo de oportunidades

Prioridad: **A** = pedido por Arturo o rompe el primer uso, **B** = ayuda mucho en la primera semana, **C** = pulido.

Resumen:

| ID | Momento | Qué falta | Mecanismo recomendado | Frecuencia | Prio |
|---|---|---|---|---|---|
| G1 | Dashboard de una cuenta nueva | Decir qué hacer primero | M6 (hero) + M1 corto | Hero: mientras no haya tienda. Diálogo: 1 vez | A |
| G2 | Crear tienda | Que trae sucursal principal y caja | M4 + M5 | Nota: siempre. Aviso completo: 1 vez | A |
| G3 | Crear producto | Producto = ficha; variante = lo que se vende | M4 con diagrama + M5 | Nota: siempre. Resto: 1 vez | A |
| G4 | Tienda recién creada, sin productos | Próximo paso: cargar el primer producto | M6 / M7 | Mientras haya 0 productos | A |
| G5 | Primera venta (POS) | Qué es abrir caja y un turno; modos pagada/impaga | M1 corto + M4 | Primera vez | B |
| G6 | Medios de pago y Mercado Pago | Qué conviene activar al empezar | M7 + M4 | Mientras falte | B |
| G7 | Tienda pública | Que existe, su dirección y cómo compartirla | M5 | 1 vez | B |
| G8 | Sucursales | Qué es principal, para qué sirve una segunda, stock por sucursal | M4 + M6 | Siempre / vacío | B |
| G9 | Vencimientos y lotes | Que activarlo cambia cómo se carga el stock | M4 antes del interruptor | Siempre | B |
| G10 | Empleados | Qué significa cada permiso; qué ve quien es invitado | M4 + M5 | Siempre / 1 vez | B |
| G11 | Modo Vender / Comprar | Qué es "Comprar" y por qué está vacío | Ocultar o M4 | Siempre | B |
| G12 | Navi | Qué le puedo pedir | M1 corto o ejemplos en el chat | Primera vez | C |
| G13 | Campañas, promociones, categorías | Para qué sirven | M6 | Mientras esté vacío | C |
| G14 | Estados vacíos en general | Criterio único | Regla de §5.4 | — | B |
| G15 | Ayuda y docs | Que existe `/guide`; páginas "Docs" que dicen "próximamente" | M8 | Siempre | C |
| G16 | Registro, confirmación y primer ingreso | Qué pasa después de crear la cuenta | A verificar | — | B |

Los detalles de cada una vienen abajo. Para G1, G2 y G3 hay diseño; para el resto, el hallazgo y la recomendación.

### 5.1 G1: dashboard de una cuenta nueva

**Hoy** (verificado en código): el tour arranca solo y señala el botón "Crear tienda" con un tooltip que se descarta. La card de la primera tienda (`FirstStoreCTA`) está al 50% de opacidad hasta el hover. El saludo dice "¡Hola, {nombre}!". Los "consejos" de abajo son decorativos y solo se ven desde `md`. El interruptor Vender/Comprar no se explica.

**Falta:** una frase que diga "para empezar, creá tu tienda", un botón que se vea como la acción principal, y una idea de lo que viene después (cargar productos y vender).

**Opciones**

| Opción | Qué es | A favor | En contra |
|---|---|---|---|
| A | Solo el tour, pero con la card a opacidad plena y el botón primario | Mínimo cambio | El tooltip se cierra y la card vuelve a ser una más |
| B | Diálogo de bienvenida (1 a 3 pantallas) antes del tour | Cuenta qué es Lanzate y qué se hace primero | Dos superposiciones seguidas; no deja nada fijo en pantalla |
| C | **Hero** en lugar de la grilla mientras haya 0 tiendas: tres pasos numerados (1 Creá tu tienda, 2 Cargá tus productos, 3 Empezá a vender) y un botón grande | Siempre visible, no se descarta, **desaparece solo** al crear la tienda | Es más trabajo de interfaz |
| D | C + una bienvenida corta (1 pantalla) la primera vez | Saludo y orientación al entrar | Si se suma al tour, se vuelve ruido |

💡 **Recomendación: D, con el tour partido.**
- **Hero (M6)** mientras la cuenta no tenga tienda. Es la respuesta a "no hay nada que le indique qué hacer". No usa marca guardada: el dato (0 tiendas) alcanza.
- **Diálogo de 1 pantalla (M1)** solo la primera vez, que termina en **"Crear mi tienda"** (abre directamente el formulario) y un "Ahora no".
- **Tour:** los pasos *intro* y *primera tienda* los reemplazan el diálogo y el hero. Los pasos de **Navi**, **Nueva venta** y **atajos** pasan a mostrarse cuando la cuenta ya tiene tienda (a verificar si "Nueva venta" sirve sin tienda; probablemente no). Así no hay dos superposiciones seguidas y cada paso apunta a algo que se puede usar.
- **El tour sigue existiendo** y sigue repitiéndose desde el menú del avatar.

Texto de ejemplo (es, a pulir):
- Diálogo, título: «Bienvenido a Lanzate, {nombre}»
- Diálogo, cuerpo: «En unos minutos vas a tener tu tienda online. Primero creás la tienda, después cargás tus productos y ya podés vender, en el mostrador o por internet.»
- Botones: «Crear mi tienda» / «Ahora no»
- Hero: «Empecemos por tu tienda» con los pasos «1. Creá tu tienda · 2. Cargá tus productos · 3. Empezá a vender».

**Frecuencia:** hero mientras haya 0 tiendas; diálogo una vez; tour de las funciones, una vez cuando haya tienda.

**A verificar:** cómo se ve la cuenta nueva en móvil y escritorio; si la cuenta FREE llega al límite de tiendas (`CreateStoreButtonGate`) y qué muestra el hero en ese caso; qué ve quien entra solo como empleado (no debería ver el hero).

### 5.2 G2: crear una tienda (y qué trae)

**Concepto a transmitir:** una tienda no es una sola cosa. Al crearla, Lanzate crea además:
1. una **sucursal principal**, con el **mismo nombre que la tienda** (se puede renombrar; no se puede borrar, según `/guide`);
2. su **Caja principal** (para cobrar en mostrador).
Y varios datos que el formulario pide **pertenecen a la sucursal**, no a la tienda: contacto, dirección, horarios, delivery y retiro.

**Hoy:** el paso "Entrega" dice «tu sucursal principal puede enviar pedidos…» sin definirla. El texto `branchSetupHint` ("Podés configurar la dirección y horarios de tu sucursal principal más tarde…") **no se usa en ninguna parte**. Después de crear, un spinner de "Redirigiendo" y el checklist de la sucursal en `/operations`, donde por primera vez aparece "tu sucursal principal".

**Opciones**

| Opción | Qué es | A favor | En contra |
|---|---|---|---|
| A | **Paso 0** informativo dentro del formulario | Difícil de no ver | Pasa de 5 a 6 pasos; frena a quien ya sabe |
| B | **Diálogo previo** al abrir el formulario (primera vez) | Se ve antes de empezar | Una superposición más; se descarta sin leer |
| C | **Nota fija** en el paso 1 y en el paso "Entrega" | Barata, siempre disponible, usa el texto que ya existe | Se puede no leer |
| D | **Pantalla de "tu tienda está lista"** en lugar del spinner de "Redirigiendo" | Es el momento de más atención; cuenta lo que *se creó* en vez de lo que *se va a crear* | Hay que cambiar un estado del formulario |

💡 **Recomendación: C + D.** No se agrega paso ni diálogo previo (el formulario ya avisa que "solo el nombre es obligatorio").
- **C (siempre):** en el paso 1, bajo el nombre: «Tu tienda arranca con una **sucursal principal** (el local desde el que vendés). Después podés sumar más.». En el paso «Entrega», reutilizar `branchSetupHint` y aclarar que ese delivery y retiro son los de la sucursal.
- **D (completo la primera vez, una línea después):** la pantalla que hoy muestra el spinner pasa a mostrar, antes de redirigir, tres líneas: «Tu tienda **{nombre}** está lista», «Creamos su sucursal principal **{nombre}** y su caja principal» y «Siguiente: completá la dirección y los horarios». Con botón «Ir a mi tienda» y redirección automática solo si el usuario no tocó nada (❓ ¿se justifica la espera? Alternativa: sin redirección automática la primera vez).
- **Del segundo alta en adelante:** el toast dice «…con su sucursal principal».
- **Nombrar bien:** en la lista de sucursales, la sucursal principal debería mostrar una **etiqueta "Principal"** visible (a verificar si ya existe).

**Frecuencia:** nota fija siempre; pantalla completa la primera vez que *esa persona* crea una tienda (marca local + 0 tiendas previas); después, una línea.

### 5.3 G3: crear un producto (producto vs variante)

**Concepto a transmitir:**
- El **producto** es la ficha: nombre, fotos, descripción, categoría.
- La **variante** es lo que se **vende**: tiene su propio precio, stock, SKU y código de barras. En la caja y en un pedido, lo que aparece es la variante.
- Un **producto simple** es un producto con **una sola variante** (que Lanzate crea sola y no se ve).
- El **stock** se carga por variante y **por sucursal** (el formulario ya dice en qué sucursal entra el stock inicial).

**Hoy:** un diálogo para elegir el método de carga; luego 4 pasos. El paso 3 ofrece «Producto simple / Con variantes» con ejemplos buenos («una lámpara», «una remera en talles S/M/L y varios colores»), pero **llega en el paso 3**, y solo dice *cuándo usar variantes*, no *qué es cada cosa*. En el paso 1 solo se sugiere usar variantes si el nombre ya existe. Después de crear: un toast.

**Opciones**

| Opción | Qué es | A favor | En contra |
|---|---|---|---|
| A | **Paso 0** informativo | Se ve antes | 5 pasos en vez de 4; no sirve a quien carga el décimo producto |
| B | **Explicación en el diálogo de método** (la primera pantalla que se ve), con un diagrama chico y plegable | Es el primer lugar visible, antes de escribir nada, y no suma pasos | Si no se abre, no se lee |
| C | **Nota fija con diagrama en el paso 3** («Producto → variantes») y un "¿qué es esto?" | Está donde se decide; siempre disponible | Tarde: el usuario ya cargó nombre e imágenes |
| D | **Después de crear**, en el detalle del producto (primera vez): «Este producto tiene 1 variante: la que se vende. Podés agregar más desde Variantes» | El usuario ya vio el resultado real | Llega tarde para decidir bien |
| E | **Reencuadrar los textos**: el paso 3 pasa a llamarse «¿Cómo lo vendés?», y la lista de variantes en el detalle se rotula «Variantes (lo que se vende)» | Sin componentes nuevos | No alcanza solo |

💡 **Recomendación: B + C + D + E.** Sin pasos nuevos.
- **B (primera vez, y solo si la tienda tiene 0 productos):** en el diálogo de método, una tarjeta plegable con el diagrama: *Remera* (producto) → *S · Rojo / M · Rojo / M · Azul* (variantes, cada una con precio y stock). Una línea: «Cargás el producto una vez y vendés sus variantes.»
- **C (siempre):** el mismo diagrama en pequeño como "¿qué es esto?" junto al título del paso 3.
- **D (primer producto):** banner descartable en el detalle del producto recién creado.
- **E:** cambios de rótulos.
- **El diagrama es un componente reutilizable**, no tres textos distintos.
- **Descartar A**, salvo que la prueba con usuarios nuevos muestre que no se ve B.

**A verificar:** si el flujo de **IA**, **escaneo** y **código de barras** pasan por los mismos 4 pasos o saltan alguno (el paso 3 podría no mostrarse); si la **importación de productos** (`features/product-import`) tiene su propia explicación; cómo se muestran variantes en el detalle (`product-admin-variants-list.tsx`).

**Frecuencia:** B y D la primera vez (marca local + 0 productos); C y E siempre.

### 5.4 G14: criterio común para estados vacíos

💡 Un estado vacío bueno responde tres preguntas: **qué es esto**, **para qué sirve** y **cuál es el primer paso (con botón)**. Estado de los que se encontraron en `messages/es.json`:

| Pantalla | Texto actual | Responde |
|---|---|---|
| Campañas | «¡Todavía no tenés campañas! Creá una para empezar.» | Primer paso sí; qué es y para qué sirve no |
| Temas de apariencia | «Sin temas configurados. Creá tu primer tema…» | Sí, con botón |
| Lotes de vencimiento | «¡Todavía no tenés lotes registrados! Registrá lotes…» | Sí |
| Reportes de vencimiento | Explica cómo se crea un reporte | Sí |
| Cajas | «Esta tienda no tiene cajas activas.» | No |
| Sucursales | «Todavía no tenés sucursales. Creá una…» | No pasa en una tienda del dueño (siempre hay una principal) |
| Productos, Órdenes, Empleados, Proveedores, Órdenes de compra, Categorías, Promociones | **A verificar** | — |

La auditoría de cada una se hace en la primera etapa, con una cuenta nueva.

### 5.5 Resto del catálogo

**G4, tienda recién creada sin productos (A).** Hoy el checklist solo cubre la sucursal (contacto, dirección, horarios, imágenes) y el pago. **No dice "cargá tu primer producto"**, que es lo que destraba todo lo demás. 💡 M6 en la lista de productos vacía («Acá van a estar todos los productos que vendés. Cargá el primero.», botón «Crear producto») y una línea en el checklist mientras `productCount` sea 0. Sin marca guardada: desaparece al cargar el primero.

**G5, primera venta (B).** «Abrir caja» pide contar el efectivo sin decir qué es una caja ni un turno ("¿por qué tengo que abrir algo para vender?"). Los modos de la venta (pagada/impaga) se explican en una línea cada uno. 💡 Una pantalla corta la primera vez que se abre la caja («Una caja es donde se registra el efectivo del día. Abrís un turno al empezar y lo cerrás al terminar») y una nota fija en el diálogo de apertura. **A verificar:** si el punto de venta obliga a abrir turno, y qué ve alguien sin productos cargados (la pantalla muestra «Carrito vacío» y «Escaneá un código, buscá un producto…»).

**G6, medios de pago y Mercado Pago (B).** El panel de cobros tiene muchas opciones (varios pagos, pagar después, reservas, fiado, límites) con descripciones largas. Para quien empieza falta saber **qué conviene activar primero**. 💡 Una variante de M7: «Para empezar a cobrar: 1. Elegí tus medios de pago 2. Conectá Mercado Pago (opcional)», y la agrupación de lo avanzado bajo un título «Opciones avanzadas». El aviso de "sin medios de pago" del checklist ya es no descartable: se mantiene.

**G7, tienda pública (B).** Al crear la tienda nadie dice que **ya existe una tienda online** en `{subdominio}.lanzate.app`, ni cómo verla o compartirla (hay un `ShareStoreDialog`). El paso "Tienda pública" del formulario la define, pero tampoco aclara que sin productos está vacía. 💡 La pantalla de G2 incluye la dirección con botones «Ver mi tienda» y «Copiar enlace».

**G8, sucursales (B).** `/guide` dice qué es la principal y que recibe el stock inicial. Nada de eso está en la pantalla de sucursales. 💡 Etiqueta "Principal" y una nota fija: «La sucursal principal no se puede borrar. Sumá otras si tenés más locales; el stock se maneja por sucursal.»

**G9, vencimientos y lotes (B).** El interruptor de "controlar vencimientos" del formulario cambia **cómo se carga el stock** (por lotes, desde Vencimientos). Ya hay dos specs de pulido (`2026-10-04-product-expiry-ux`, `2026-11-30-expiry-activation-with-lots`). 💡 No duplicar: revisar si cubren un aviso **antes** de activar y, si no, sumar una nota fija. Cruzar con ambos antes de planificar.

**G10, empleados (B).** El tour de operaciones menciona "Empleados" y el formulario de invitación existe. Falta (a verificar): qué significa cada permiso en lenguaje llano, qué recibe y ve la persona invitada la primera vez (`/invite/[token]` y `EmployeeStoreHome`). ❓ Pregunta 4 de los requisitos.

**G11, Vender / Comprar (B).** El interruptor está en el encabezado del dashboard sin explicación y "Comprar" lleva a «Comprar próximamente». Un usuario nuevo lo toca y encuentra una pantalla vacía. 💡 Ocultarlo hasta que exista, o mantenerlo con una nota. ❓ Pregunta 3.

**G12, Navi (C).** Está en el tour y en `/guide`. Falta saber **qué se le puede pedir**. 💡 Revisar si el chat inicial muestra ejemplos («Quiero crear un producto nuevo», «¿Cuánto vendí en los últimos 30 días?» ya existen en `/guide`); si no, reusarlos como sugerencias.

**G13, campañas, promociones, categorías (C).** Los vacíos de campañas y apariencia piden una acción sin decir para qué sirven. Va con G14.

**G15, ayuda y docs (C).** `/guide` está en "Ayuda & Recursos", no donde el usuario se traba. Las páginas **Docs** (tienda y perfil) dicen "próximamente": son callejones sin salida en el menú. 💡 Cada guía de este spec termina con un enlace «Más ayuda» a la sección correspondiente de `/guide`, y las páginas Docs se sacan del menú o se llenan (❓ pregunta 5).

**G16, registro, confirmación y primer ingreso (B, a verificar).** No se revisó lo que ve la persona entre «crear cuenta», la confirmación de email, aceptar términos y el primer ingreso al dashboard. Si hay un salto confuso, es el primer lugar donde se pierde alguien. Se incluye en la auditoría de la primera etapa.

## 6. Diseño técnico propuesto (a grandes rasgos)

💡 Sin código todavía. Es la forma esperada, para estimar.

- **Dónde vive:** se amplía `features/onboarding/` (ya tiene el tour, el contexto de usuario y el almacenamiento). Una subcarpeta `guides/` con:
  - `constants/guide-ids.ts`: los identificadores (`welcome-dialog`, `store-created`, `product-model`, etc.).
  - `hooks/use-first-time-guide.ts`: recibe `guideId` y `eligible` (dato del servidor) y devuelve `{ shouldShow, dismiss, reset }`. Usa `isOnboardingCompleted` / `markOnboardingCompleted`.
  - `components/`: `ConceptExplainer` (el diagrama producto → variantes y el de tienda → sucursal), `GuideDialog` (M1), `GuideCallout` (banner descartable M5), `NextStepHero` (M6 del dashboard).
  - Un gestor mínimo (contexto) para mostrar una guía a la vez con el tour.
- **Textos:** `messages/es.json` y `messages/en.json`, bajo `onboarding.guides.*` (los de producto y tienda pueden quedar junto a su formulario por consistencia: a decidir en el plan). Se elimina o se reutiliza `branchSetupHint`.
- **Datos:** el servidor pasa `eligible` desde donde ya tiene el dato (cantidad de tiendas en el dashboard, `productCount` en operaciones). Sin acciones ni tablas nuevas.
- **Tour:** `build-onboarding-steps.ts` se parte en dos para G1 (antes y después de tener tienda).
- **Prisma:** sin cambios (queda congelado en 7.2.0).
- **Pruebas:** unitarias con `bun run test` y `__tests__/helpers/render-with-intl.tsx` (sin mockear `next-intl`), nunca contra la base real. Cubren: el hook (elegible/no elegible, marca, reinicio), que cada guía se cierre con Esc, que no se apilen dos, y que no se muestren con la marca puesta. La prueba de que se *ve bien* es manual.
- **Prueba manual (a escribir en el plan):** cuenta nueva en escritorio y móvil, en `es` y `en`, recorriendo G1 → G2 → G3 → G4, y repetir con una cuenta que ya tiene datos para comprobar que **no** aparece nada.

## 7. Etapas sugeridas (sin tareas)

1. **Etapa 1: auditoría con cuenta nueva + base de guías.** Recorrer todo con una cuenta limpia en el navegador, resolver los "a verificar" de §5, completar §5.4, y construir el hook y los componentes comunes. Sin cambios visibles todavía, salvo textos.
2. **Etapa 2: G1 (dashboard).** Hero, diálogo corto y tour partido.
3. **Etapa 3: G2 y G7 (tienda).** Notas fijas y pantalla de "tienda lista".
4. **Etapa 4: G3 y G4 (producto y primer producto).** Diagrama, notas, banner y estado vacío.
5. **Etapa 5 en adelante:** los ítems B y C que se decidan, de a uno.

## 8. Riesgos

- **Ruido:** demasiadas guías hacen que el usuario las cierre todas sin leer. Por eso la regla de una a la vez y de "solo la primera vez" para lo que no es un concepto.
- **Repetición en otro dispositivo:** aceptado por la decisión de `localStorage`. La condición por datos lo reduce, pero no lo elimina para G5 y G12, que no tienen un dato que los acote. ❓ Si molesta en la práctica, la única salida limpia es guardar la marca en la base (migración, con Prisma congelado).
- **Mantenimiento de los textos:** cada guía duplica copy en dos idiomas. 💡 Mantenerlas cortas y con un componente por concepto.
- **Choque con trabajo en curso:** la rama `feature/offline-compliance` toca `private-shell.tsx` y `private-header-nav.tsx`, que también influyen en dónde se montan las guías globales. Desarrollar este spec sobre `main` ya actualizado.
- **Specs vecinos:** `2026-10-04-product-expiry-ux`, `2026-11-30-expiry-activation-with-lots` y `2026-10-03-employee-permissions-ui` pueden cubrir parte de G9 y G10. Revisarlos antes de planificar.

## 9. Preguntas abiertas

Las de `planning/requirements.md` §7, más:
- ❓ G1: ¿marcar el diálogo al mostrarlo o al cerrarlo? (§4)
- ❓ G2: ¿la pantalla de "tienda lista" redirige sola o espera un clic la primera vez?
- ❓ G3: ¿se prueba primero la opción B sola, sin C ni D, para medir si alcanza?
