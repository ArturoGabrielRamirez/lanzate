# Revisión de código, etapa 2A, vuelta 2 (2026-12-12)

Ronda de mejora de interfaz posterior a la vuelta 1 (pedida tras la prueba manual).
Resultado: **LISTO** (0 bloqueantes, 0 importantes, 4 menores). Estado de la etapa: `en tests`.

Verificado: `bunx tsc --noEmit` sin errores fuera de `__tests__`; `bunx eslint` limpio sobre `features/dashboard`, `store-cards-skeleton.tsx`, `dashboard/page.tsx` y el test; `bun test __tests__/features/dashboard/dashboard-welcome-dialog.test.tsx`: 10 de 10.

## Recorrido

- **Cadena de alto.** `BlueprintFrame fillHeight` es `flex h-full flex-col` y su caja interna `flex flex-1 flex-col`; la página pone `flex-1` al contenedor y `min-h-0 flex-1` a la sección; `StoreStats` ya era `flex-1 min-h-0`; el hero `flex-1`. Con tiendas, `StoresGrid` es un hijo sin `flex-1` (su alto es el del contenido) y el contenedor externo no tiene `min-h-0`, así que la sección no puede achicarse bajo su contenido: la grilla no se estira ni cambia. Modo "comprando" y `SavedCopyBanner`: sin efecto.
- **Esqueleto.** `firstStore` devuelve la forma del hero fuera de la grilla; sin `firstStore` es la grilla de antes. La página lo decide con `storesCount === 0`.
- **Accesibilidad.** Pasos en `<ol>`/`<li>` (orden real). El ícono se mece solo si `reduceMotion` es falso (`animate` queda en `undefined`, sin repetición) y las entradas usan `initial={false}`. Foco: el diálogo es el `Dialog` global (Radix atrapa el foco); `onCloseAutoFocus` lo deja en `body` a propósito porque se abre el formulario de tienda. Jerarquía: el título del hero es `Title size="md"` (h3) bajo el encabezado de la sección.
- **Textos.** es y en paralelos, voseo correcto en es (Creá, Elegí, dejala, Cargá, Sumá, Empezá, Cobrá, podés). Todas las claves de `hero` (10) y `welcome` (6) tienen uso en el código; `dialog.later` también. `intro` y `firstStore` ya salieron en la vuelta 1. Sin huérfanas.
- **Veracidad del diálogo.** «efectivo, transferencia o tarjeta» coincide con `OrderPaymentMethod` (`CASH`, `TRANSFER`, `CARD`, además de MercadoPago, cuenta corriente y otro); «stock y pedidos» existen.
- **Convenciones.** Imports con `@/`, sin Prisma, sin `<button>`, badge ni fila a mano. Todo el CSS propio es de layout (`flex`, `gap`, `min-h`, `overflow-y-auto`, `grid`). No cuentan, por decisión del usuario, `descriptionClassName` ni `size-8` sobre `Item`.

## Hallazgos (todos menores)

1. **`features/dashboard/components/dashboard-welcome-dialog.tsx:39-46`.** El diálogo no pasa `description` a `GuideDialog`, y Radix avisa en consola «Missing Description or aria-describedby» (se ve en la corrida de tests). El lector de pantalla no recibe el cuerpo asociado. Propuesta: pasar `t('welcome.body')` como `description` de `GuideDialog` (ya la soporta) y sacar el `Text` del cuerpo, o dejar el `Text` y no dar `description` con `aria-describedby`. Es la opción más simple y evita tocar el global.
2. **`messages/*.json`, repetición con el hero.** El cuerpo del diálogo («vender, en el mostrador o por internet») y `hero.step3Hint` («Cobrá en el mostrador o por internet») dicen casi lo mismo, y «stock» está en `welcome.point3` y en `hero.step2Hint`. No es falso ni molesta, pero el diálogo aporta menos de lo que podría. Propuesta opcional: que el cuerpo del diálogo hable de tiempo y acompañamiento, no de dónde se vende.
3. **`dashboard-first-step-hero.tsx:79,93` y `dashboard-welcome-dialog.tsx`.** `className="h-full"` sobre `IndustrialCard` y sobre `Item` es evitable solo si el global lo permite; mientras no se toque `Item` queda como está. Sin acción, anotado.
4. **`dashboard-first-step-hero.tsx:33`.** `useIsMobile()` devuelve `false` en el primer render y cambia después de montar: en móvil los pasos pasan de vertical a horizontal con un salto breve. Propuesta (opcional): resolver el layout con clases responsive (`flex-row md:flex-col`) si `Item` lo permite; si no, dejarlo.

## Documentación puesta al día

- `tasks.md`: `Estado: en tests`.
- `spec.md`: bloque «Etapa 2A, ronda de mejora de interfaz» en «Lo que cambió al implementar».
- `agent-os/refactor-log.md`: la fila de la 2A suma la ronda de mejora.
- `audits/` y `docs/`: sin notas afectadas. Fila legal: sin cambios.

## Pendiente para tests

Las expectativas de pasos del test del diálogo ya están ajustadas. Si se aplica el hallazgo 1, un caso que compruebe que el diálogo tiene descripción accesible (`aria-describedby`).

## Archivos tocados por esta revisión

`agent-os/specs/2026-12-08-first-time-guidance/spec.md`, `tasks.md`, `reviews/stage-2a-code-review-2.md`, `agent-os/refactor-log.md`.
