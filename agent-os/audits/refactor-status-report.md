# Estado del refactor de componentes globales: qué se hizo y qué falta

Informe del 2026-10-26, sobre `dev` v0.105.10. Es un resumen de `agent-os/refactor-log.md` y `agent-os/branch-plan.md` pensado para quien retome el estilo de la interfaz, en particular para coordinar con lo que está haciendo Horacio en la tienda pública.

**Cómo leer los números.** Los conteos "hoy" salen de un `grep` sobre `features/` y `app/` (sin `features/shadcn/components/ui/`), igual que la auditoría original (`audits/global-components.md`, hecha en v0.103.3). Son aproximados: sirven para ver la tendencia, no para prometer cifras exactas.

---

## 1. Lo que ya está hecho

El objetivo es que botones, campos, badges, tablas y diálogos salgan de los componentes de `features/global/`, y no de código armado a mano en cada pantalla. Entre v0.103.1 y v0.105.10 se hicieron unas 35 ramas.

| Tema | Qué quedó | Versiones |
|---|---|---|
| Código sin uso | Borrados `bottom-menu`, `discover-button`, `dynamic-toolbar`, el checkout de varios pasos, `storefront-home`, 14 bloques `{false && ...}` y 3 encabezados huérfanos | v0.103.4, v0.104.2, v0.104.9 |
| Botones | `Button` y `ExpandToggleButton` adoptados en 11 chevrones, 9 botones de ícono, 8 links, cookie-banner, Navi, guía y más | v0.103.5, v0.104.7, v0.104.10, v0.104.13 |
| Campos de formulario | `CheckboxField` nuevo, `SelectField` controlado; empleados, campañas, legal, vencimientos, checkout, POS y filtros sin `select`, `textarea` ni fecha nativos | v0.103.7 a v0.104.1 |
| Números | `NumberStepper` y `NumberField` industrial, con − y + opcionales y selector de unidad (23 formularios) | v0.104.14 a v0.104.17 |
| Etiquetas y opciones | `Badge` industrial (mapas de color a variantes), `SelectableChip`, `ToggleGroup` | v0.104.4, v0.104.5, v0.104.8, v0.104.11 |
| Tablas | `IndustrialTableHeader` e `IndustrialTableRow` (10 tablas) | v0.104.2 |
| Tarjetas | Tarjetas de métodos de pago, tarjetas de estadística del perfil (`IndustrialCard`) | v0.104.14, v0.105.1 |
| Navi | Selector y pantalla de bienvenida compartidos, elección de tienda en el panel flotante y en móvil, idioma de respuesta y límites | v0.105.2 a v0.105.4 |
| Editor de markdown | `MarkdownEditor` global para los dos formularios legales | v0.105.5 |
| Diálogos | 9 confirmaciones hechas a mano pasan a `ConfirmDialog`; ahora se pide confirmación antes de desconectar MercadoPago, borrar una imagen de la galería y borrar un tema; `ImageLightbox` global | v0.105.6 a v0.105.8 |
| Campanas | `BellPopover`, `PopoverDrawer` y `NotificationListRow` para las tres campanas | v0.105.10 |
| Popups (2026-11-25, sin versionar) | Nada fuera de los componentes base importa `dialog`, `drawer`, `sheet`, `popover`, `dropdown-menu`, `command` ni `tooltip` de shadcn. `Tooltip`, `AutocompleteField` y `ReasonDialog` globales; `Drawer` anidado automático; paneles del cobro como `PopoverDrawer`; `CheckoutSuccessOverlay` rehecho. Ver `popups-homogenization-2026-11.md` | sin versionar |

Además salieron arreglos que aparecieron en el camino: error de hidratación de fechas en `/orders`, títulos repetidos del editor legal, invitaciones de empleados, lotes sin seguimiento de vencimiento, reseñas falsas de la tienda y el error del menú de avatar en `/u/...`.

**Cómo se movieron los conteos (aproximado):**

| Elemento | Auditoría (v0.103.3) | Hoy |
|---|---|---|
| `<button>` nativos | 111 | ~48 (30 archivos); muchos son excepciones legítimas |
| `<input>` nativos | 42 | ~22 (unos 16 son excepciones) |
| `<select>` nativos | 13 | 1 |
| `<textarea>` nativos | 3 | 0 |
| `ConfirmDialog` | 6 usos | 15 |
| `Drawer` crudo fuera de los componentes base | 8 archivos | 0 (2026-11-25; solo queda `cart-drawer`, un `Sheet` de la tienda pública) |

## 2. Lo que falta

### Ya planificado (en orden)

| Rama | Contenido | Tamaño | Estado |
|---|---|---|---|
| 3g, rama 2 | `OptionSelect`: un solo componente para los tres selects de filtro de órdenes (estado, pago, canal), que eran el mismo archivo copiado | S | Hecha (v0.105.11) |
| 3g, rama 3 | Popover de dirección de la caja con `PopoverDrawer` (toca el POS; se prueba con cuidado) | S | Hecha (v0.105.12) |
| 3h | Superficies, tablas y skeletons a mano: ~18 archivos con `animate-pulse`, 4 `<table>` hechas a mano, 13 usos de `Card` de shadcn fuera de `global`, badges armados con `<span>` | M | Pendiente |
| 3i | Estados globales: `EmptyState` (hoy ~34 pantallas arman su "sin resultados"), `ErrorState` (24 archivos con error a mano, 8 son listas), `Spinner`, `error.tsx` y `loading.tsx` por ruta (hoy hay 0) | M | Pendiente |
| 3j | Resto de formularios: `<form>` y `<label>` nativos (8 y 9 archivos en la auditoría; en parte los cubrió la 3c, hay que revisar) | S-M | Por revisar |
| 3k (a–e) | Fechas, números y zona horaria según idioma: hoy `es-AR` o `es-ES` fijos en ~54 archivos y `toLocale*` directo en ~45. Análisis hecho, con decisiones abiertas (ver sección 3) | M-L | Análisis hecho |
| 3l | Navegación con idioma: ~20 archivos con `next/link` directo, `useRouter`/`usePathname` de `next/navigation`, 2 paginadores propios, `PageHeader` en solo 8 de 76 páginas | S-M | Pendiente |
| Tokens | Colores `success`, `warning` y `info`; escalón `text-2xs` (hoy `text-[10px]` y `text-[11px]` en ~55 archivos); escala de `z-index`; radios y sombras; colores fijos en `.tsx` | M | Pendiente |
| Media | Unificar las cargas de imagen: qué herramientas lleva cada una (galería, recorte no destructivo por coordenadas, quitar fondo, borrado con confirmación). Análisis primero | M | Pendiente (sin nombre aún) |
| Tipos | Mover los `interface` y `type` que siguen dentro de `.tsx` a `types/` (~63 archivos) | M | Pendiente |
| Reglas | `feature/eslint-conventions`: reglas para que los nativos no se vuelvan a acumular | M | Diferida, con el senior |

### Deuda técnica anotada

- ~42 tests viejos que fallan en `dev` (3 conocidos con detalle). Rama sugerida: `fix/stale-tests`.
- `get-nearest-expiry-batch.action.ts` usa Prisma directo: pasarlo a `data` y `service`.
- La carpeta local corrupta `features/employees/__tests__/access-gating.test.ts` hace que `tsc` se saltee la verificación.
- Landing vieja sin uso: `page.legacy.tsx`, `hero-section*` y `contact-form-dialog`. Candidata a borrarse.
- Cantidad del carrito del POS: evaluar si usa un stepper global.

### Funciones que surgieron (no son refactor)

- `feature/follow-requests-in-notifications`: que las solicitudes de seguimiento sean un tipo más de aviso en la campana de la cuenta, con Aceptar y Rechazar. Hoy el perfil propio muestra dos campanas.
- `feature/action-verification-code`: pedir un código por mail antes de acciones sensibles (reusa el OTP que ya existe), y avisar al dueño cuando un encargado cambia la cuenta de MercadoPago.
- Método de pago propio con nombre y cuenta corriente de clientes (diferido; análisis en `audits/custom-payment-methods-and-customer-accounts.md`).
- Una sola mascota de Navi con estados (el panel móvil de Navi ya usa el `Dialog` global desde el 2026-11-25).

## 3. Lo que depende de Horacio o necesita una decisión de ambos

La tienda pública (`features/storefront`, `app/[locale]/s/...`) **no se tocó** en todo el refactor, por pedido. Estas piezas quedan esperando que termine su estilo:

| Pieza | Qué falta |
|---|---|
| `ProductImageGallery` | Su visor de imagen sigue siendo el viejo (sin Escape, sin foco atrapado, el fondo hace scroll). Cuando termine, se cambia ese bloque por `ImageLightbox` (una línea) |
| `variant-selector`, `Badge` de shadcn, `cart-drawer` | Se usan en la tienda pública; se revisan cuando su estilo esté definido |
| Tokens | Los colores `success`/`warning`/`info` y la escala de `z-index` conviene definirlos mirando también el estilo nuevo de la tienda |
| Onboarding en `/u` | Se puso un `NextStepProvider` vacío para que el menú de avatar no rompa. Falta decidir si el tour debe poder iniciarse desde las páginas de perfil |
| 3k, zona horaria | Decidir si va una zona fija (Buenos Aires) o la de cada persona, y si la cookie con la zona entra como funcional en el cartel de cookies |

## 4. Orden sugerido

1. ~~Terminar 3g (`OptionSelect` y popover de dirección)~~: cerrada (v0.105.10 a v0.105.12).
2. 3i (estados globales): es lo que más pantallas toca, y mejora la experiencia de forma visible.
3. Rama de tokens, junto con lo que defina Horacio para la tienda.
4. 3h, 3l y 3k en el orden que convenga (3k y 3l tocan idioma y rutas: se prueban en español e inglés).
5. Media y tipos.
6. Al final, `feature/eslint-conventions`, con la lista de excepciones de `refactor-log.md` sección 5, para que no se vuelva a acumular.

Las ramas de funciones (`follow-requests-in-notifications`, `action-verification-code`) se pueden intercalar en cualquier momento.
