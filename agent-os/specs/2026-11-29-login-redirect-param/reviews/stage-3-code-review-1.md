# Etapa 3: revisión de código, vuelta 1

Fecha: 2026-12-07. Rama `feature/storefront-guest-menu` (desde `dev` v0.114.4), sin commitear.

Archivos revisados: `features/storefront/components/storefront-guest-menu.tsx` (nuevo), `features/storefront/components/storefront-header.tsx`, `messages/es.json`, `messages/en.json`, `tasks.md`. También se leyeron `storefront-account-menu.tsx`, `storefront-auth-link.tsx`, `storefront-mobile-menu.tsx`, `ui/storefront-dropdown-menu.tsx` y `features/shadcn/components/ui/dropdown-menu.tsx`.

## Resultado

**LISTO.** Sin bloqueantes ni importantes. Dos observaciones menores de estilo.

## Lo que se verificó

- **Igual al botón de cuenta.** El disparador es idéntico a `storefront-account-menu.tsx:45-58`: `StorefrontDropdownMenuTrigger asChild` > `StorefrontButton type="button" size="icon"`, misma variante (la por defecto), `className="overflow-hidden rounded-full font-bold"`, `UserRound` `h-4 w-4`, `aria-label={t('title')}`. El contenido usa el mismo `align="end" className="w-48"`. El botón deja de ser `variant="ghost"` a propósito (spec, sección 6).
- **`StorefrontAuthLink` como hijo de `StorefrontDropdownMenuItem asChild`.** El `Slot` de Radix le pasa `role="menuitem"`, `tabIndex`, `className`, los manejadores (`onClick`, `onKeyDown`, `onPointerMove`…) y la `ref`. `StorefrontAuthLink` (`storefront-auth-link.tsx:23,36`) esparce `...anchorProps` sobre el `<a>`, y con React 19.2 la `ref` llega como prop común: el foco, las flechas y Esc de Radix andan sobre el `<a>`. Con Enter, Radix llama a `click()` del elemento y el `<a>` navega. Queda un solo elemento interactivo (el `<a>` es el ítem; no hay enlace dentro de otro ítem). El `href` se arma al abrir el menú (el contenido va en un portal que se monta al abrirse), así que ya tiene `window.location` y apunta al traspaso de sesión o al login con `redirect`, como en el drawer.
- **Sin elementos nativos ni globales.** Comprobaciones 1 a 6b de la sección 8 de `agent-os/audits/storefront-ui-components.md`, corridas desde la raíz: 2, 3, 4, 5, 6 y 6b vacías. La 1 devuelve solo lo que ya estaba y está permitido o es previo (`Spinner` en `checkout-placing-order.tsx`, `WhatsAppIcon` en dos archivos, la plantilla de email del servicio de confirmación); nada de los archivos de esta etapa. El archivo nuevo no tiene `<a>`, `<img>`, `<button>` ni `<div>` propios.
- **Estilo.** Igual que el vecino `storefront-account-menu.tsx`: `'use client'` sin punto y coma, comillas simples, sin punto y coma al final, imports externos (`lucide-react`, `next-intl`) y después `@/` en orden alfabético, la línea larga de `StorefrontDropdownMenu*` en un solo import como en el vecino. El header sigue con su propio estilo (con punto y coma).
- **Encabezado.** El bloque de invitada (`storefront-header.tsx:178-180`) ahora es `<StorefrontGuestMenu />` dentro de `hidden lg:block`; el drawer (`lg:hidden`) no cambió. Se quitaron `UserRound`, `StorefrontAuthLink` y `StorefrontButton`, que quedaban sin uso (ningún otro uso en el archivo). Desaparece el `aria-label="Iniciar sesión"` fijo en español.
- **Textos.** `storefront.header.accountMenu.login` en los dos idiomas («Iniciar sesión» / «Log in»), al lado de `logout`; los JSON parsean.
- **`aria-label` «Mi cuenta» para invitada.** Tiene sentido: es el mismo control que con sesión, y el lector de pantalla anuncia «Mi cuenta, botón, menú» y adentro «Iniciar sesión». Lo decidió el spec (sección 6).
- **«Crear cuenta».** No está, como pidió el usuario y dice el spec (secciones 10 y 12).
- **Fidelidad al plan.** Coincide con la sección 6 del spec y con las cuatro casillas de la etapa 3. Nada de más ni de menos; no hace falta "Lo que cambió al implementar".
- **Verificación.** `bunx tsc --noEmit`: 0 errores. `bunx eslint` sobre los dos `.tsx`: sin errores ni avisos.
- **Permisos, transacciones y escrituras:** no aplica (solo interfaz, sin acciones ni datos).

## Hallazgos

1. **menor** · `features/storefront/components/storefront-guest-menu.tsx:36`: `className="flex cursor-pointer items-center gap-2"` repite lo que el ítem ya pone (`DropdownMenuItem` base tiene `flex items-center gap-2 cursor-pointer`, y el `Slot` lo combina con el `<a>`). El menú de cuenta usa solo `className="cursor-pointer"` (`storefront-account-menu.tsx:62,68`). No cambia nada visible. Propuesta: dejar `className="cursor-pointer"` para que los dos menús se lean igual.
2. **menor** · `features/storefront/components/storefront-header.tsx:16-19`: el comentario de cabecera quedó cortado raro («StorefrontAccountMenu,» / «StorefrontGuestMenu,» sola en una línea / «StorefrontLanguageSwitcher and CartDrawer…»). Propuesta: reacomodar el párrafo para que las líneas tengan largo parejo.

Observación sin cambio pedido: ya existía `storefront.header.mobileMenu.login` con el mismo texto. El spec eligió una clave nueva en `accountMenu`, al lado de `logout`; queda así.

## Preguntas para el usuario

Ninguna.

## Documentación actualizada

- `tasks.md`: casillas de la etapa 3 verificadas; `Estado: en tests`.
- `agent-os/refactor-log.md`: fila nueva en el historial (componente `StorefrontGuestMenu`).
- `spec.md`: sin cambios (la implementación coincide con el plan).
- `agent-os/audits/*.md` y `docs/*.md`: ninguna nota habla del control de invitada del encabezado; no hubo nada que actualizar.
