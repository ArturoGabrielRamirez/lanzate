# Etapa 5, revisión de código, vuelta 1

Resultado: **CON OBSERVACIONES**.

## Hallazgos

1. **Importante — seguridad de datos:** `countPendingOfflineLogoutItems()` devolvía 0 cuando IndexedDB no estaba disponible o la lectura fallaba. El cierre podía interpretar que no había cola y pasar `keepQueue: false`, borrando ventas pendientes. Se corrigió para devolver `null` y frenar el cierre sin navegación ni borrado.

2. **Importante — criterio duplicado:** el hook implementaba la decisión de cierre sin usar `planOfflineLogout()`, aunque esa utilidad pura forma parte del diseño de la etapa. Se conectó el hook a la utilidad para las ramas sin red, sin pendientes y con pendientes.

3. **Menor — aviso faltante:** el menú de usuario no mostraba ningún toast ante un `{ hasError: true }` del logout. Se agregó el aviso localizado.

## Documentación actualizada

- `tasks.md`: estado cambiado a `en revisión`.
- `messages/es.json` y `messages/en.json`: nuevo texto del menú ante error de cierre.

---

# Etapa 5, revisión de código, vuelta 2

Resultado: **LISTO**.

## Hallazgos

No quedan hallazgos bloqueantes ni importantes.

Los hallazgos menores de la vuelta 1 fueron resueltos:

1. La lectura fallida de la cola devuelve `null` y bloquea el cierre; sin IndexedDB disponible devuelve `0`, que es seguro porque no puede haber cola persistida en ese entorno.
2. El hook usa `planOfflineLogout()` para decidir las ramas.
3. Los tres llamadores con aviso propio mantienen el toast de error; el menú de usuario usa el texto localizado.

## Cobertura agregada

- `diff-offline-access.test.ts`: incluye tiendas que ganan `canSell`.
- `list-supabase-auth-storage-keys.test.ts`: fragmentos y claves de auth.
- `local-sign-out.test.ts`: stop de refresh y limpieza manual.
- `use-offline-safe-logout.test.tsx`: offline, rechazo, timeout, `hasError`, cola y error de inspección.
- `offline-logout-dialog.test.tsx`: confirmar y cancelar.
