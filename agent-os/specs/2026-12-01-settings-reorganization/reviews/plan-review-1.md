# Revisión del plan, vuelta 1: reorganizar la configuración de la tienda

Revisado: `spec.md` y `tasks.md` contra `planning/requirements.md` y el código de la rama `perf/pos-new-sale-fast-load`. Primera vuelta: no hay informes anteriores.

## 1. Resultado

**BLOQUEADO** (cuatro hallazgos importantes y ninguno bloqueante duro). Lo bueno: el plan es sólido, las anclas archivo:línea que verifiqué son correctas, no hay migraciones ni columnas borradas, el nav está bien relevado y la seña es chica. Hay que cerrar los cuatro importantes antes de implementar; con eso queda listo.

## 2. Tabla de cobertura (requisito, spec, etapa)

| # | Requisito | Spec | Etapa | Estado |
|---|---|---|---|---|
| 1 | Borrar código muerto (`TaxRateCard`, `LimitToggleRow`, `PaymentsBranchesSection`, `AlertCard`) | 2.5 | 1 | Cubierto. Verifiqué con `Grep`: cero importadores fuera de su archivo y de `types/components.ts` |
| 2 | Borrar `isEnabled` (pantalla, acción, tipos, layout, cierre), sin tocar la base | 2.2, 4.1, 4.2, D1 | 2 | Cubierto y ampliado (empleados, insignias). Ver hallazgo 1 |
| 3 | Seña por defecto al POS, o plan B | 2.4, 4.4, D4-D6 | 3 | Cubierto, con huecos. Ver hallazgo 2 |
| 4 | `NavBtn.group`, encabezado, separador en riel, barra móvil lo ignora | 6.1 | 4 | Cubierto |
| 5 | Orden, nombres y atajos en las copias del menú, una fuente, clave `SHIPPING` | 2.1 (N1-N13), 6.1 | 6 | Cubierto (13 puntos, más que las 3 copias de los requisitos). Ver hallazgos 5 y 7 |
| 6 | Página `settings/shipping` con permisos y `StoreAccessDenied` | 2.3, 6.2 | 6 | Cubierto |
| 7 | Tarjeta de MP en Cobros; `mp-account` solo saldo y pagos, con acceso a Cobros | 2.3, 6.2 | 5 | Cubierto |
| 8 | `settings/page.tsx` con redirección | 2.3 | 6 | Cubierto |
| 9 | Nombre y descripción en General (acción, Yup, revalidar header y tienda pública) | 4.3 | 7 | Cubierto |
| 10 | Textos a mano a `messages` (Apariencia, Legales, WhatsApp) | 2.5, D11 | 8 | Apariencia y WhatsApp cubiertos. Legales: el spec dice que ya usa `useTranslations`; lo verifiqué (`legal/page.tsx`, `store-legal-edit-form.tsx`) y es cierto. Hay que decírselo a Horacio, el requisito lo daba por pendiente |
| 11 | Enlaces a pantallas movidas siguen válidos | 2.3 | 5, 6.12 | Cubierto (grep de `settings/payments` y `mp-account` completo: callback, banner, mail, home de operaciones, tarjeta, diálogo, guía) |
| 12 | Tests que se rompen | 9 | 2-8 | Cubierto; el spec corrige que ninguno de los cinco se rompe (coincide con lo que leí) |
| 13 | Documentación y refactor-log | 5 | 9 | Cubierto |
| Decisión | Sin migraciones ni cambios de Prisma | 3, 12 | todas | Cumplido: no hay tarea que toque `schema.prisma` ni `migrations/` |
| Decisión | Alertas "Próximamente", 🚧 del POS sin cambios | 12 | n/a | Cumplido |

## 3. Verificación puntual de lo pedido

1. **Lectores de `Store.isEnabled`.** Recorrí todo `features/`, `app/`, `lib/`, `scripts/`, `proxy.ts` y los `*.sql`/`*.mjs`. Los lectores reales de `Store.isEnabled` son exactamente los del spec: `require-store-access.service.ts:121`, `store-card.tsx:195,223,287` (el `:223` está dentro de un bloque ya comentado en `:205-234`; solo `:195` y `:287` son código vivo), `store-header-visual.tsx:155`, `get-store-layout-data.action.ts:42`, `get-store-general-settings.data.ts:8,14`, `update-store-general-settings.action.ts:30,35`, `general-settings-content.tsx`, `general-settings-skeleton.tsx`, los tipos de `general-settings.types.ts` y `store.ts:132`, y la escritura de `delete-store.data.ts:44`. No hay otro lector oculto (los demás `isEnabled` son de `BranchPaymentMethod`). Los 112 llamadores de `requireStoreAccessForAction` heredan el cambio; es lo que describe el spec. **Cobertura de lectores: completa.** Lo que falta es una decisión (hallazgo 1) y el orden con el plan del POS (hallazgo 4).
2. **Copias del nav.** Todas las que existen están en N1-N13 y todas cambian en la etapa 6, salvo lo anotado en el hallazgo 5. Encontré además una copia a mano que el spec no nombra: `store-admin-sidebar.tsx:286-335` arma su propia lista de Configuración sin pasar por `getSubNavButtons`. Está sin uso (comentado en el layout), así que no rompe nada, pero el spec solo la cubre por las etiquetas.
3. **Sin migraciones ni columnas borradas.** Confirmado. Tampoco se agrega ningún valor por defecto nuevo. Un cierre de tienda ya no deja `is_enabled = false`; nada lo lee.
4. **Seña contra el POS.** Ver hallazgo 2.
5. **Zonas compartidas.** Ver hallazgo 3.

## 4. Hallazgos

### 1. importante: D1 está marcada ✅ pero la decisión del usuario se tomó sobre una premisa falsa

- `spec.md` 10 (D1) y 4.1; `requirements.md:11` y `:44`; `require-store-access.service.ts:121-123`.
- Los requisitos dicen "ningún código lo lee para bloquear nada" y piden borrar interruptor, acción, tipos, lectura del layout y escritura del cierre. El spec amplía el alcance a quitar el bloqueo a empleados (112 llamadores de `requireStoreAccessForAction`) y las insignias de la lista de tiendas y del encabezado. Es un cambio de comportamiento que Horacio no aprobó, y la pregunta P1 solo se activa "si la consulta devuelve filas". Si la consulta no devuelve nada, el spec lo trata como resuelto, pero el cambio igual existe: una tienda que se deshabilite entre la consulta y el despliegue (con el interruptor viejo aún activo) quedaría reactivada para sus empleados sin aviso.
- Propone:
  - Pasar D1 a ❓ y preguntarle a Horacio antes de la etapa 2, con la premisa corregida (ver Pregunta 1).
  - Repetir la consulta de `is_enabled = false and deleted_at is null` el mismo día del despliegue de la etapa 2, no solo antes de implementar (agregarlo como tarea 2.11 de `tasks.md`).
  - Dejar escrito en la etapa 2 que, si Horacio elige conservar el bloqueo, la etapa 2 se reduce a: sacar la escritura del cierre y el dato muerto del layout, y el interruptor **no** se borra.

### 2. importante: la precarga de la seña se pisa con el resincronizado de `handleCheckout` y no define dos caminos

- `features/sales/components/pos-page-content.tsx:276-287`, `checkout-single-step.tsx:328-333`, spec 4.4, 8 y tarea 3.4.
- (a) Con "Reservado" como modo por defecto, `handleCheckout` deja el modo en `RESERVED` y una fila por el total, y después `pricing.refresh().then(...)` llama a `resyncSinglePaymentRow(payments, total, fresh)` con el arreglo **original capturado** (fila = total viejo). Si el total cambió, devuelve una fila con el total nuevo completo y la escribe con `setValues`, pisando la seña que el hook ya había propuesto. Como el modo ya era `RESERVED` (no hay transición), la regla "solo al entrar" del spec no la vuelve a proponer; el cajero ve el total completo en vez de la seña. La tarea 3.4 dice "no tocar" ese archivo, y el criterio 8 de la prueba manual (modo por defecto Reservado) solo se prueba sin cambio de total, que es el caso feliz.
- (b) Pasar de `UNPAID` a `RESERVED`: `UNPAID` no requiere pago, pero conserva las filas (`values.payments` no se limpia); el efecto de auto-inicialización de `:328-333` solo corre si la lista está vacía. El spec no dice qué pasa si al entrar a `RESERVED` la lista está vacía (por ejemplo, los medios de pago de la sucursal todavía cargando, tema del plan de carga rápida): el auto-init crea una fila por el total completo **después** de que el hook ya decidió "no hay nada que proponer", y esa fila queda sin seña.
- Propone:
  - Hacer que la lógica de re-proponer cuente la fila "igual al total completo del total actual, en modo `RESERVED`, que el propio efecto no escribió" como candidata solo cuando el total cambió en ese mismo render (no por transición de modo), o bien que `handleCheckout` pase `resyncSinglePaymentRow` a un `setValues` funcional que lea las filas actuales. Cualquiera de las dos; el spec tiene que elegir una y listar `pos-page-content.tsx` en la tabla de la etapa 3 y en la zona de Horacio.
  - Definir el caso de lista vacía con el auto-init (que el hook espere a tener una fila).
  - Agregar ambos casos a `calculate-deposit-prefill.test.ts` y un paso 9 a la prueba manual (cambio de total al abrir el cobro con Reservado por defecto).

### 3. importante: la sección de zonas ajenas está incompleta

- `spec.md` sección 11 ("Archivos de zonas ajenas"); `agent-os/standards/feature-pipeline.md` regla "Zonas compartidas con Arturo".
- El estándar dice que casi todo lo que no es POS ni tienda pública es zona de Arturo y que el plan debe listar **todos** los archivos ajenos. La tabla omite:
  - etapa 1: los cuatro componentes borrados (`features/stores/components/settings/payments/*`, `alerts/alert-card.tsx`) y `features/stores/types/components.ts`, `create-store.service.ts`;
  - etapa 2: `features/stores/components/settings/general/*`, `update-store-general-settings.action.ts`, `get-store-general-settings.data.ts`, `general-settings.types.ts`, los tests de `__tests__/features/stores/`, y `docs/store-delete.md`;
  - etapas 5 y 6: `app/[locale]/(private)/stores/[subdomain]/settings/**` (páginas nuevas y recortadas), `payments-accordion-provider.tsx`, `store-page-header.constants.ts`, `use-store-page-header-data.ts`;
  - etapa 7: todo lo nuevo (acción, `data`, esquema, tarjeta) y, sobre todo, que es la **primera** acción de ajustes que admite a un empleado con `can_manage_store`: toca el modelo de permisos de empleados (zona compartida), no solo "administración de tienda";
  - etapa 8: `features/stores/components/settings/appearance/*` y `app/.../settings/appearance/page.tsx`.
- Propone: reescribir la tabla por etapa con todos los archivos (agrupados por carpeta alcanza), marcar en negrita lo compartido (`require-store-access.service.ts`, `delete-store.*`, la acción nueva de la etapa 7, `messages/*.json`) y agregar a Arturo como aviso previo de las etapas 2 y 7 en `tasks.md`.

### 4. importante: choque con el plan de carga rápida del POS sin orden explícito en `tasks.md`

- `spec.md` sección 11 ("Zona de Horacio") y 4.1; `agent-os/specs/2026-12-01-pos-new-sale-fast-load/spec.md:467,488` y `tasks.md:61,120,326`.
- El plan del POS tiene casos de prueba y de prueba manual de "empleado con la tienda deshabilitada" que esperan que `requireStoreAccessForAction` la rechace con `DISABLED` (`resolvePosStoreAccess`, `pos-startup.dbtest.ts`). Con la etapa 2 esos casos dejan de ser verdaderos. El spec lo anota en la sección 11 pero ni `tasks.md` de esta obra ni el del POS tienen una tarea o un orden: el que se mergee segundo rompe tests del otro. Además, la etapa 3 y la etapa 8b del POS tocan `checkout-single-step.tsx`.
- Propone:
  - Agregar en la etapa 2 de `tasks.md` una tarea "avisar a Horacio y mergear después del plan del POS, o actualizar los casos 'tienda deshabilitada' de ese plan en el mismo cambio".
  - Fijar un orden en el encabezado de `tasks.md`: POS fast-load antes que las etapas 2 y 3 (o la 3 antes y se rebasa).
  - En el plan del POS, anotar que el caso "deshabilitada" pasa a probarse solo con `CLOSED`/`NO_PERMISSION` (es de Horacio, se lo pasa el coordinador).

### 5. menor: contradicción entre spec y tareas sobre quién importa los atajos, y objeto nuevo sin pedido

- `spec.md` 6.1 (D7) vs `tasks.md` 6.7; `features/global/constants/keyboard-shortcuts.ts` (sin imports de otras features).
- El spec dice que `keyboard-shortcuts.ts` usa `STORE_SETTINGS_SHORTCUTS` de `features/stores/constants/routes.ts`; la tarea 6.7 edita las listas a mano. Si se importa, `features/global` pasa a depender de `features/stores` (hoy ese archivo es puro y sin dependencias). Además, el requisito 5 pedía "una sola fuente (`getSubNavButtons`)"; el objeto nuevo es un agregado.
- Propone: no crear `STORE_SETTINGS_SHORTCUTS`; mantener las listas a mano y dejar el test de coincidencia que compara las tres copias (sidebar, barra, ayuda, proveedor) contra una lista fija dentro del test. Si Horacio prefiere el objeto, que viva en `features/global` y no en `stores`.

### 6. menor: la etapa 6 es muy ancha

- `tasks.md` etapa 6 (14 archivos más `messages`, 1,2 días, el propio spec la llama "la más ancha").
- Propone partirla: 6a (ruta `shipping`, redirección de `/settings`, `payments-accordion-provider`, recorte de Cobros, `STORE_SETTINGS_SECTIONS.SHIPPING`) y 6b (mapa del sidebar, etiquetas, atajos, títulos, guía, `messages`). La app anda al final de cada una: 6a deja a "Envíos" accesible por URL aunque el menú no lo muestre; hay que ponerlo antes de 6b. El corte propuesto en el plan (6.9 y 6.10 aparte) no reduce el riesgo real, que es el menú.

### 7. menor: textos y docs que quedan con los nombres viejos

- `messages/es.json:2629` y `en.json:2625` (`configuredIn`: "Se cambia en Configuración › Caja / POS" / "Settings › POS / Register"); `es.json:2953` y `en.json:2944` (`store.settings.pos.title`, el título de la pantalla); `docs/inventory-store-close.md:21` y `docs/store-create.md:16` (nombran `isEnabled`).
- La tarea 6.11 renombra `store.sidebar.*` y `storePageHeader.*` pero no estas tres claves, así que el menú diría "Punto de venta" y la pantalla y un cartel "Caja / POS". La tarea 2.7 solo corrige `docs/store-delete.md`.
- Propone: sumar `store.settings.pos.title` y `configuredIn` a 6.11, y `inventory-store-close.md` y `store-create.md` a 2.7 (la 9.2 los agarraría, pero mejor en la etapa 2).

### 8. menor: borrar claves de insignia solo por ruta completa

- `tasks.md` 2.8 y 2.9; `messages/es.json:1756-1757` y `:2729`.
- Hay dos conjuntos de claves de insignia (`disabledTooltip`/`disabledBadge` en el namespace del encabezado y `disabledBadge` en el de la tarjeta) y **otra** `disabledTooltip` que sí se usa (`es.json:7507`, `storefront.checkout.branch.disabledTooltip`).
- Propone: indicar las rutas completas de las claves a borrar y que el `Grep` previo sea por clave completa, no por nombre.

### 9. menor: una de las tres apariciones en `store-card.tsx` está en código comentado

- `store-card.tsx:205-234` es un bloque comentado que contiene dos de las tres apariciones de `!store.isEnabled`.
- Propone: en la tarea 2.8, borrar solo las dos vivas (`:195` y `:287`) y dejar el bloque comentado como está (no es parte del pedido), o borrarlo entero y decirlo. Evita que el implementador discuta cuál tocar.

## 5. Revisado sin hallazgos

- Datos: no hay cambios de modelo; `Decimal`, índices y `onDelete` no aplican. El `updateMany` con `deletedAt: null` de la acción nueva es correcto para no resucitar una tienda cerrada.
- Concurrencia: la edición de nombre es una sola escritura sin lectura previa que importe; sin bloqueos que se crucen con los de órdenes o stock.
- Permisos: la acción nueva chequea en el servidor (`requireStoreAccessForAction`), no solo en la pantalla; el dueño siempre pasa. La página `shipping` repite el chequeo de `payments`. `mp-account` sigue solo para dueño.
- Sin conexión: la seña es cálculo local; el servidor sigue aceptando seña parcial (`amount >= 0.01`). La redirección y el resto son interfaz.
- Convenciones: acción con `actionWrapper`, Yup, `data` aparte, textos en es y en. El spec anota correctamente que `general-settings-fetcher.tsx` usa `prisma` directo y no lo toca.
- `E` en Configuración no choca con el `E` de vencimientos (`store-keyboard-shortcuts-provider.tsx:178-182` corta en Configuración porque `segment !== 'products'` y `isOpsContext` es falso). Hay otros `useHotkeys('e')` en listas, pero viven en otras pantallas.

## 6. Preguntas para el usuario

1. **¿Se borra también el bloqueo a empleados y la insignia "Deshabilitada"?** Hoy `isEnabled = false` bloquea toda acción de un empleado y muestra la insignia; los requisitos decían que no lo leía nadie. Opciones:
   - (a) Borrar todo (interruptor, bloqueo, insignias). Las tiendas que hoy estén deshabilitadas vuelven a operar para sus empleados.
   - (b) Igual que (a), pero reactivando antes a mano las tiendas que devuelva la consulta (lo hace Arturo o Horacio).
   - (c) Mantener el bloqueo y las insignias, y solo sacar la escritura del cierre y el dato muerto del layout; el interruptor queda (no se borra).
   - **Recomiendo (b)** si la consulta devuelve pocas filas y se sabe de quiénes son; si no devuelve ninguna, (a). En los dos casos repetir la consulta el día del despliegue.
2. **¿Quién puede guardar ajustes?** (es la P2 del spec). Hoy las once acciones de ajustes son solo dueño; la acción nueva de nombre y descripción admitiría a empleados con `can_manage_store`. Opciones: (a) dejarlo así y anotar el desfasaje; (b) pasar todas a `can_manage_store` (otro trabajo, zona compartida con Arturo); (c) la acción nueva solo para el dueño. **Recomiendo (a)**.
3. **Aviso, sin decisión:** Legales ya usa `messages` (no tiene textos a mano), así que la parte de Legales del pedido 10 queda sin trabajo. Confirmar que no se refería a otra cosa (por ejemplo los ejemplos de formato `**texto**`, que no son traducibles).

## 7. Archivos tocados

- `C:\dev\lanzate\agent-os\specs\2026-12-01-settings-reorganization\reviews\plan-review-1.md` (nuevo, este informe).
- Ningún otro archivo (no se editaron `spec.md`, `tasks.md` ni código).

## 8. Conclusión

**BLOQUEADO**. Falta: relabelar D1 y preguntarle a Horacio (hallazgo 1), definir cómo se evita que `handleCheckout` pise la seña y el caso de lista vacía (2), completar la tabla de zonas de Arturo (3) y fijar el orden con el plan del POS (4). Los demás son menores y pueden entrar en la misma vuelta de corrección.
