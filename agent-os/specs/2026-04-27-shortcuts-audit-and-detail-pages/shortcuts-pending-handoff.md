# Shortcuts — Pendientes para rama futura

**Contexto:** La rama `feature/keyboard-accessibility-complete` se mergeó con todo el sistema base funcionando. Lo que queda depende de componentes que el compañero está rediseñando. Cuando estén listos, crear una nueva rama y atacar todo junto.

---

## Qué falta implementar

### 1. Profile — shortcuts no conectados
- `A` → abrir upload de avatar (el dispatch existe, falta el listener en el componente de avatar)
- `B` → abrir upload de banner (ídem)

### 2. Store settings — navegación por sub-secciones
- `J + 1-6` → navegar entre General / Payments / POS / Alerts / Appearance / Danger
- Agregar `shortcut` props a los 6 items en `store-admin-sidebar.constants.tsx`
- Ampliar el `routes` map en `store-keyboard-shortcuts-provider.tsx` (hoy solo tiene `routes[1][1]`)

### 3. Checkout form — keys mal asignadas
- Reemplazar `Alt+1-5` por `1-5` (plain) para cambio de modo
- Eliminar `Alt+Enter` para agregar fila de pago (`+` ya lo hace)

### 4. Status bar — hints faltantes
- `idleShortcuts` y `cartShortcuts`: agregar `Q` (Tienda) y `W` (Sucursal)
- `searchShortcuts`: mostrar las 4 flechas (↑↓←→) en vez de solo ↓
- `checkoutShortcuts`: agregar `1-5` (Modo), `D` (Dirección), flechas (Navegar pagos)

### 5. Help modal — entradas faltantes en el registry
- U, D, 1-5 del checkout (sin Alt)
- Completar `comingSoon: false` en entradas que ya funcionan

### 6. Order detail — shortcuts menores
- `C` → copiar referencia del pedido al clipboard
- `E` → editar orden (evaluar si existe acción en el momento)

### 7. Formularios — scan pendiente
- Product form: verificar Enter/Esc
- Branch create/edit form: ídem
- Agregar entradas `comingSoon: true` al registry para las que falten

---

## Cómo retomar

1. Leer este archivo
2. Leer `agent-os/specs/2026-04-27-shortcuts-audit-and-detail-pages/tasks.md` para el detalle técnico de cada punto
3. Revisar qué componentes cambió el compañero y ajustar el plan según la nueva estructura
4. Crear rama `feature/shortcuts-phase-2` (o similar) y atacar en orden de impacto
