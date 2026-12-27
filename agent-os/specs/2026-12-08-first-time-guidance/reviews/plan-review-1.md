# Revisión del plan, vuelta 1

Carpeta: `agent-os/specs/2026-12-08-first-time-guidance/`. Revisado: `spec.md`, `tasks.md` contra `planning/requirements.md` y el código de la rama `feature/first-time-guidance` (sobre `v0.117.0`).

## Resultado: CON OBSERVACIONES de peso (hay 3 hallazgos importantes; ningún bloqueante)

Según la guía, `LISTO` exige no tener importantes. Hay tres, así que el plan **vuelve al redactor** antes de implementar (el resultado formal es `BLOQUEADO` hasta cerrarlos; ver conclusión).

## Cobertura de requisitos

| Requisito (requirements.md) | Spec | Etapa |
|---|---|---|
| §3 Persistencia en `localStorage`, sin tabla ni migración | §3, T1 | 1 (todas) |
| §3 Formato caso por caso, "siempre" vs "primera vez" | §1, §4.1, §3 (tabla de marcas) | 1 a 4 |
| §3 Se reutilizan tour, `onboarding-storage`, checklist, "Repetir recorrido" | §2, §5 | 1, 2 |
| §7.1 Tour partido: antes de tener tienda solo diálogo + hero; Navi, Nueva venta, atajos con tienda | §4.2, §4.5 | 2 |
| §7.2 Primera entrega G1 a G4, G7 dentro de G2 | §1 | 2 a 5 |
| §7.3 a §7.5 Fuera: modo Comprar, empleados invitados, Docs | §12 | n/a (correcto) |
| §7.6 Sin analítica, prueba manual con cuenta nueva y con datos | §9 | pruebas manuales de 2 a 5 |
| §7.7 Cada guía se repite desde su lugar ("?" de la nota fija) | §4.2 (G1 por el menú), §4.6-C (G3), nota de G2 en §6 | 1, 2, 3, 4 |
| §7.8 G1 se marca al cerrar | §4.1, T2 | 1, 2 |
| §7.9 G2 no redirige sola | §4.4 | 3 |
| §7.10 G3 = B + C + D + E, un único diagrama; A descartada | §4.6 | 4 |
| §7.11 Fila legal en `agent-os/legal/06`, sin tocar `01` a `05` | §5, §11 | 1 |
| §5.1 a §5.7 No bloquear, una cosa a la vez, sin red, es/en, globales, accesible | §4.3, §6, §8 | 1 a 5 |
| RF-3 regla de "primera vez" | §4.1 | 1 |
| RF-1, RF-4, RF-5 (catálogo, mecanismos, orden) | Enviados al historial de git (§ intro del spec) | n/a |

Todo ✅ de §7 tiene sección y etapa. Observaciones de cobertura: la regla de "una cosa a la vez" (§5.2) tiene un hueco, ver hallazgo 1; y D1 a D4 siguen como ❓ abiertos mientras `requirements.md` dice "sin ❓ abiertos".

## Hallazgos

1. **importante** — `spec.md` §4.3 y T3; `tasks.md` etapa 3. La pantalla "tienda lista" no pasa por el gestor, pero el tour del dashboard sí puede abrirse justo en ese momento. Al crear la primera tienda, `createStoreAction` revalida `/dashboard` (`features/stores/actions/create-store.action.ts:63-64`) y el shell vuelve a calcular `hasOwnStore = !!defaultStoreId` (`private-shell.tsx:119-125`), que pasa a verdadero. La persona sigue en `/dashboard`, la cuenta es reciente y la marca `dashboard` no está puesta: el auto-inicio reescrito (spec §4.2) reclama el gestor y arranca el tour de Navi / Nueva venta / atajos **encima** de la pantalla "tienda lista" (o bajo ella, según el z-index). Contradice §5.2 de los requisitos (dos superposiciones no se apilan) y la justificación de T3 ("no se apilan con nada que se abra solo"). **Propone:** que `showStoreCreated` reclame el gestor (prioridad 5) y libere al cerrar, así el tour espera; o que el auto-inicio del tour no arranque mientras `storeCreated` esté abierta. Agregar el caso a la tabla de §8 y a los tests de la etapa 2 y 3.

2. **importante** — `spec.md` §4.5 y §6 (fila "Dashboard, 0 tiendas"); `features/dashboard/components/store-stats-container.tsx:16-24`. Cuando `getUserStoresAction` falla (o no hay payload), el contenedor ya renderiza `StoreStats` con `stores={[]}`, `userId=""`. Con el cambio, `stores.length === 0` pinta el hero y el diálogo de bienvenida ("Empecemos por tu tienda", «Crear mi tienda») a una cuenta que **sí** tiene tiendas, en un navegador sin marca. Hoy ese caso solo mostraba el `FirstStoreCTA`. El spec dice "Error de datos: lo de la página (`dashboard.errors.loadingError`)", pero el código no lo hace así. **Propone:** que el contenedor distinga el error (por ejemplo pasar `loadFailed` o renderizar el estado de error) y que el hero y el diálogo solo salgan con carga correcta y 0 tiendas. Sumar el caso a §8 y a los tests de `StoreStats`.

3. **importante** — `spec.md` §4.2 ("Repetir recorrido" con tienda) y §2 fila 27; `features/onboarding/hooks/use-onboarding-tour.ts:25-41`. Hoy `startTour` navega a `/dashboard` y arranca el tour de inmediato porque el primer paso (`intro`) se ancla al logo del header, que sigue montado durante la navegación (comentario en `use-onboarding-tour.ts:26-30`). El plan quita `intro`: el primer paso pasa a ser `naviCard` (`#naviCardDesktop`, `#naviBottomNav` en móvil, ver `build-onboarding-steps.ts:92,107`), cuyo destino puede no existir todavía en la página de origen (el desktop vive en la grilla del dashboard). Resultado: "Repetir recorrido" desde otra pantalla puede arrancar con un paso sin objetivo. **Propone:** que `startTour` desde otra ruta navegue y arranque cuando el destino exista (reintentos de selector en el primer paso, como ya hace `firstStoreStep`, `selectorRetryAttempts: 5`), o que arranque desde un efecto al llegar a `/dashboard`. Agregar el caso a la etapa 2 y a `use-onboarding-tour.test.tsx`.

4. **menor** — `spec.md` §10 D1 a D4 y `tasks.md` etapa 2 última tarea / etapa 4 tarea D3. Cuatro ❓ siguen abiertos aunque `requirements.md` §7 dice "Sin ❓ abiertos". D1 en particular **reinterpreta** el punto 1 de §7 (los pasos "pasan a mostrarse cuando ya hay una tienda"): con la opción recomendada (a) solo se ven en cuentas de menos de 14 días. Es razonable, pero tiene que cerrarlo el usuario, no quedar implícito. **Propone:** el coordinador pregunta D1 a D4 antes de la etapa 2 (D1) y la 4 (D2, D3); recomendaciones del plan: D1 (a), D2 (a), D3 (b), D4 (a). Ver preguntas.

5. **menor** — `spec.md` §4.6-D. El banner de G3-D se decide solo por `countStoreProductsData === 1` y la marca. Una tienda vieja con un único producto, abierta en un navegador sin marca, lo ve una vez; no hay ventana de recencia como en D1. Inocuo (es descartable), pero la regla "dato + marca" queda más amplia que el resto. **Propone:** aceptarlo y dejarlo escrito en §8, o sumar la misma ventana de cuenta reciente.

6. **menor** — `spec.md` §4.4. `handleComplete` en `create-store-form-content.tsx:63-127` es un `useCallback` cuyas dependencias no incluyen el contexto; para capturar `hasOwnStore` "antes de la acción" hay que sumarlo a las dependencias (o leerlo por ref), si no se puede capturar un valor viejo. Anotarlo en la tarea de la etapa 3.

7. **menor** — `tasks.md` etapa 1, auditoría manual (puntos 1, 9 y el archivo `agent-os/audits/first-time-guidance-audit.md`). La auditoría recorre vacíos de nueve pantallas, el alta de cuenta (G16) y llena la tabla de G14: son ítems fuera de esta entrega (G5 a G16), y el criterio de terminado de la etapa 1 queda esperando una hora de trabajo manual del usuario. Nada del plan los consume. **Propone:** dejar de la auditoría solo lo que resuelve un "a verificar" de G1 a G4 (puntos 2 a 8, 10), y mover el resto a la rama siguiente; no condicionar el cierre de la etapa 1 a la auditoría.

8. **menor** — `spec.md` §6, `storeBranch.note` y `tasks.md` etapa 3. El texto lleva `**sucursal principal**` (negrita en Markdown). `next-intl` no interpreta Markdown: hace falta `t.rich` o quitar los asteriscos. **Propone:** decidir `t.rich` con `<b>` en `es` y `en`, o texto plano.

9. **menor** — `tasks.md` etapa 2, tamaño. 15 tareas (hero, diálogo, tour partido, gestor, `startTour`, esqueletos, mensajes, test del shell). Es la etapa de más riesgo y el corte "mínimo para el lanzamiento". **Propone:** si se la parte, que la primera mitad sea hero + diálogo + esqueleto + `FirstStoreCTA`, y la segunda el tour partido y el auto-inicio.

10. **menor** (simplicidad) — `spec.md` §4.3 prioridades 10/20/30 y `useFirstTimeGuide` con `overlay`. Con solo tres guías superpuestas (y, tras el hallazgo 1, cuatro) el gestor es proporcionado; no se pide sacarlo. Lo que sí sobra: `ConceptExplainer` con dos tamaños y dos variantes desde la etapa 1 sin consumidor hasta las etapas 3 y 4. **Propone:** crearlo en la etapa 3 (G2, `storeBranch`) y ampliarlo en la 4, así cada etapa deja código usado.

### Verificado y correcto

- `createStoreAction` y `createProductAction` con un solo llamador cada uno; no hay otros caminos que escriban lo mismo. Sin servidor, base, permisos ni concurrencia nuevos: nada que revisar en esos puntos.
- `private-shell.tsx:119-125,135-162,174-175`, `onboarding-provider.tsx:22-59`, `first-store-cta.tsx:69,71`, `create-store-form-content.tsx:115-119`, `operations/(home)/page.tsx:51,68-69`, `countStoreProductsData` (filtra `deletedAt: null`), `branch-card-row.tsx:86-92`, `branch-details-card.tsx:104-108` coinciden con lo citado.
- `CreateStoreButtonGate` ya acepta `id`; `ListBanner` tiene `onDismiss`; `CopyButton` existe.
- La limpieza por eliminación de cuenta hace `localStorage.clear()` (`clear-device-after-account-deletion.ts`): las marcas se borran, la tarea de verificación de la etapa 1 se resuelve sola.
- `dbUser.createdAt` está disponible en el shell para `isRecentAccount`.
- Sin migración, sin tocar `features/storefront`, `app/[locale]/s/`, `features/sales`, `features/cash-registers`; zonas ajenas listadas en §11.
- Convenciones: textos es/en, globales, sin `<button>` a mano, imports con `@/`. Test del shell identificado.

## Preguntas para el usuario

1. **D1, ¿cuándo arranca solo el tour de Navi / Nueva venta / atajos?** (a) solo cuentas de menos de 14 días con tienda propia; (b) nunca solo, solo por «Repetir recorrido»; (c) a toda cuenta con tienda propia sin marca. Recomendación: (a).
2. **D2, ¿la tarjeta de G3-B en el botón de la barra de la tienda?** (a) no, aparece desde la lista, el vacío y G4; (b) sumar `productCount` al layout de la tienda. Recomendación: (a).
3. **D3, ¿cómo llegar al banner de G3-D?** (a) solo si abre el producto; (b) acción «Ver producto» en el toast del primer producto; (c) redirigir al detalle. Recomendación: (b).
4. **D4, ¿hace falta forma de volver a ver la pantalla "tienda lista"?** (a) no; (b) enlace en Operaciones. Recomendación: (a).

## Archivos tocados

- `C:\dev\lanzate\agent-os\specs\2026-12-08-first-time-guidance\reviews\plan-review-1.md` (creado). No se editaron `spec.md` ni `tasks.md` ni código.

## Conclusión: BLOQUEADO

Por los hallazgos 1, 2 y 3 (importantes). Ninguno exige cambiar una decisión del usuario; son correcciones de diseño del redactor. Resueltos esos tres y consultadas D1 a D4, el plan queda `CON OBSERVACIONES` (solo menores).
