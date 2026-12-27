# Análisis: historial de actividad legible

> **Estado: terminado** (revisado el 2026-11-25). Las tres ramas están hechas: v0.105.16 (etiquetas y fechas en el idioma de la interfaz), v0.105.17 y v0.105.18 (`activity-log-details`).

Informe del 2026-10-28, sobre `dev` v0.105.15. Nació de una captura del historial (`/stores/<tienda>/history`) en español con textos en inglés y columnas poco útiles.

## 1. Qué se ve hoy y por qué

| Lo que se ve | Causa |
|---|---|
| "Order created", "Order updated"… (41 de las 46 acciones) | `ACTION_LABELS` en `features/activity-log/constants/activity-log-ui.constants.ts` está en inglés fijo. Solo 5 (las de empleados) están en español (también fijo). No pasan por `next-intl` |
| "9 days ago" con la interfaz en español | Las dos tarjetas (`activity-log-card-row.tsx`, `activity-log-card-default.tsx`) llaman a `formatDistanceToNow` de `date-fns` sin el idioma. El mismo problema está en `notifications/components/notification-item-row.tsx`. La fecha larga del tooltip usa `toLocaleString()` sin idioma |
| "Order created via POS" en Detalles | El texto se guarda ya armado en inglés en `activity_logs.details`. Hay unas 9 escrituras así (pago anulado, orden pagada, cancelada con motivo, reembolsada con monto, cambio de medio de pago, venta sin conexión descartada, cierre de tienda por baja de cuenta) |
| "cmv41vql…" en Entidad | La tabla guarda solo `entity_id` y la pantalla lo recorta con `truncateId`. No hay forma de saber qué orden, producto o empleado es |
| "—" en Detalles casi siempre | De unas 62 escrituras (`fireLog` / `insertActivityLog`) solo ~9 pasan `details`; ~10 pasan `metadata`, que la pantalla nunca muestra |
| El botón de flecha lleva a la página equivocada | `ENTITY_ROUTES`: ORDER, PRODUCT y BRANCH apuntan a `/s/<tienda>/...`, que es la **tienda pública** (la vista del comprador). La ruta de sucursal ni existe ahí (`/s/.../operations/branches/<id>`). Solo EMPLOYEE apunta bien (`/stores/<tienda>/operations/employees/<id>`) |

Notas: el modelo `ActivityLog` ya tiene `metadata Json?`, así que no hace falta migración. Las entradas de usuario (perfil público) usan la misma tabla y los mismos componentes.

## 2. Qué se propone

### A. Etiquetas traducidas
Mover las 46 etiquetas a `messages/{es,en}.json` bajo `activityLog.actions.<ACCIÓN>`. Si falta una clave, se muestra la acción cruda (como hoy). `ACTION_LABELS` se borra.

### B. Fechas según idioma
Un helper `formatRelativeTime(date, locale)` con el idioma de `date-fns` (`es` / `enUS`), usado en las dos tarjetas del historial y en la fila de notificaciones. La fecha larga del tooltip pasa a `toLocaleString(locale)`. Es un adelanto acotado de 3k; el resto de 3k (números, zona horaria) no se toca.

### C. Enlaces correctos
`ENTITY_ROUTES` apunta a la administración: `/stores/<tienda>/orders/<id>`, `/stores/<tienda>/products/<id>`, `/stores/<tienda>/operations/branches/<id>`. Para entidades borradas o tipos sin pantalla, sin botón (como hoy con USER, VARIANT, etc.).

### D. Entidad legible
Mostrar en "Entidad" un nombre en lugar del id: `#0023` para órdenes, nombre del producto, de la sucursal, usuario del empleado. Se resuelve **al leer**: `getActivityLogsData` junta los ids de la página por tipo y hace una consulta por tipo (máx. 4, `findMany` con `id in`). Funciona con las entradas viejas, sin migración. Si la entidad se borró, queda el id corto como hoy.
Cuidado: en empleados, `EMPLOYEE_INVITED` guarda el id de la invitación y el resto el del empleado; hay que mirar las dos tablas.

### E. Detalles legibles
- **Escrituras nuevas:** en lugar de un texto en inglés, guardar una clave y datos en `metadata`, por ejemplo `metadata: { detail: { key: 'orderCancelled', params: { reason } } }`. La pantalla lo traduce con `activityLog.details.<clave>`.
- **Entradas viejas:** tabla con las ~6 frases fijas conocidas ("Order created via POS", "Payment voided", "Order marked as fully paid"…) que se muestran traducidas; las que llevan datos pegados ("refunded – amount: …") se muestran tal cual, porque interpretarlas con una expresión regular es frágil.
- Ahí se aprovecha para mostrar datos útiles que ya se guardan (`metadata` de ~10 escrituras) cuando aporten.

## 3. Ramas

| Rama | Contenido | Tamaño |
|---|---|---|
| `fix/activity-log-readable` | A, B y C: etiquetas traducidas, fechas con idioma y enlaces a la administración. No toca la base | S |
| `refactor/activity-log-entities-and-details` | D y E: nombre de la entidad y detalles estructurados (cambia lo que se escribe en ~9 lugares y suma consultas de lectura) | M |

## 4. Fuera de alcance
- Quién ve qué en el perfil público (`PUBLIC_ACTIVITY_TYPES`).
- La búsqueda: hoy busca en la acción cruda, el detalle y el id. Con nombres legibles quedaría buscar por nombre; se evalúa en la segunda rama.
- El resto de 3k (números, monedas, zona horaria).

## 5. Decisiones tomadas (2026-10-28)
1. Dos ramas.
2. Detalles: clave y datos en `metadata` para lo nuevo, tabla de frases fijas para lo viejo.
3. Entidad: se guarda el nombre al escribir **y** se resuelve al leer como respaldo:
   - `insertActivityLog` (un solo lugar, sin tocar las ~62 escrituras) guarda el nombre de la entidad en `metadata.entityLabel` al crear la entrada. Una consulta extra en segundo plano por entrada.
   - Al leer se usa `entityLabel` si existe (queda como foto aunque se renombre o borre).
   - Si no existe (entradas viejas), se busca el nombre actual por tipo, y si se borró, el id corto.
