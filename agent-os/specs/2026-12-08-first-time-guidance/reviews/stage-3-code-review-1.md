# Etapa 3 (G2 y G7): revisión de código, vuelta 1

Fecha: 2026-12-12. Resultado: **LISTO** (sin bloqueantes ni importantes; 4 menores). Estado de la etapa: `en tests`.

Verificación: `bunx tsc --noEmit` sin errores fuera de `__tests__/`; `bunx eslint` sobre los 10 archivos: 0 errores y 1 aviso previo de React Compiler en `store-fulfillment-step.tsx` (`watch()` de react-hook-form, ya existía).

## Puntos críticos revisados

1. **Carrera de la reserva:** correcta. `reserveStoreCreated()` va antes de `createStoreAction` y después de `validateAllSteps()`. `cancelStoreCreated()` corre en el error de la acción (antes de bifurcar por subdominio duplicado, así que lo cubre) y en el `catch`. `showStoreCreated` solo en éxito con `payload`. El tour no puede arrancar encima: el reclamo es de prioridad 5 y el gestor ya lo tiene antes de la revalidación. Si la revalidación desmonta el hero, la continuación async sigue con las funciones estables del proveedor.
2. **`releaseOnNavigation`:** correcto. Guarda la ruta del momento del pedido (`pathnameRef`), el efecto libera cuando `pathname` cambia respecto de esa ruta, el temporizador de 10 s libera siempre, y `releaseTurn` lo cancela por cualquier camino y se limpia al desmontar. Esc/X/clic afuera pasan por `handleClose` (marca, cierra, libera).
3. **No redirige sola:** confirmado; solo «Ir a mi tienda» navega.
4. **`useCallback`:** `hasOwnStore`, `userId`, las cuatro funciones del proveedor, `router` y `locale` están en las dependencias; `isFirstStore` y `showScreen` se calculan antes de la acción.
5. **Segunda tienda en adelante:** no reserva, usa `createdWithBranch` y el camino anterior.
6. **Dirección pública:** `ROOT_DOMAIN` existe (`features/subdomain/constants/domains.ts`, `NEXT_PUBLIC_ROOT_DOMAIN`, por defecto `lanzate.app`) y `build-storefront-url.ts` lo usa; `ShareStoreDialog` (`share-store-dialog.tsx:25`) tiene la cadena fija. El spec decidió la cadena fija por consistencia (T8). No es bloqueante: queda como hallazgo para Arturo (menor 1).
7. **Textos:** es y en en paralelo, voseo, `t.rich` con `<b>`, `branchSetupHint` en español corregido (dirección, los horarios, más). Claves nuevas todas usadas (`storeBranch.*`, `concept.storeBranch.*`, `storeCreated.*`, `createdWithBranch`). `store.create.form.messages.success` no tiene uso, pero ya no lo tenía antes de la etapa (el código usaba `STORE_SUCCESS_MESSAGES.CREATED`); `redirecting` sí se usa.
8. **Componentes globales:** sin `<button>`, badge ni fila hechos a mano. `Dialog` con `DialogTitle` y `DialogDescription`; el «?» tiene `aria-label`.
9. **Zonas compartidas:** no se tocó `features/storefront`, ventas ni cajas. Se tocó `branch-card-row.tsx` (sucursales, zona de Arturo): cambio mínimo (un `Badge` con clave existente `store.branches.mainBadge`); avisarle.

## Hallazgos

1. **menor** | `store-created-guide-provider.tsx:143-144`: la dirección pública fija `lanzate.app` (en desarrollo o con otro dominio raíz el enlace apunta a producción). Existe `ROOT_DOMAIN`. Proponer a Arturo unificar este archivo y `share-store-dialog.tsx:25` en otra rama. Sin cambio ahora (decisión T8).
2. **menor** | `messages/*.json`, `store.create.form.messages.success`: clave sin uso desde antes de la etapa. No borrarla aquí (alcance); se puede limpiar con la próxima pasada de claves huérfanas.
3. **menor** | `create-store-form-content.tsx:137-138`: `closeDialog()` y la apertura del diálogo de «tienda lista» ocurren en el mismo instante (dos `Dialog` de Radix). Hay que mirar en la prueba manual que no quede el cuerpo bloqueado (`pointer-events: none`) ni el foco perdido. Si pasa, diferir `showStoreCreated` un tick. El mismo paso verifica que `PopoverDrawer portal={false}` no se recorte dentro del diálogo del formulario (`scroll="own"`).
4. **menor** | `onboarding-provider.tsx:57`: el comentario JSDoc quedó en una sola línea larga; partirlo a ~110 columnas.

## Pendiente que no es de esta etapa

- Verificar en la 2B que tras la revalidación el layout del shell recalcula `hasOwnStore` (si no, `router.refresh()` al cerrar en `store-created-guide-provider.tsx`).
- `__tests__/features/onboarding/components/onboarding-provider.test.tsx` falla (9/9): `OnboardingProvider` ahora monta `StoreCreatedGuideProvider`, que usa `useTranslations` y `useRouter`/`usePathname`. Causa confirmada leyendo el código; lo arregla `feature-tester` (renderizar con intl y router de los helpers).
- Tests de la etapa todavía no escritos (carrera de la reserva, los tres caminos de liberación, segunda tienda, camino corto).

## Documentación actualizada

- `tasks.md`: casillas verificadas, `Estado: en tests`.
- `spec.md`: sección «Lo que cambió al implementar», bloque de la etapa 3.
- `agent-os/refactor-log.md`: fila de la etapa 3.
- Legal: sin cambios nuevos (la marca `guide-storeCreated` en `localStorage` es del mismo tipo que las de la etapa 1, ya anotada). `audits/` y `docs/`: nada que cite esto.
