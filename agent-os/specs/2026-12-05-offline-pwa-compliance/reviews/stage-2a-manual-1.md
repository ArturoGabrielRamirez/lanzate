# Etapa 2a: hallazgo de la prueba manual (vuelta 1)

**Hallazgo:** al hacer click en una tarjeta de tienda del dashboard con la app sin red, la página queda rota. La ruta `/<idioma>/stores/<sub>` (`app/[locale]/(private)/stores/[subdomain]/page.tsx`) hace `redirect()` (dueño a `/operations`, empleado a `EmployeeStoreHome`) y el service worker no guarda redirecciones.

**Corrección (mínima, sin CSS):** en `features/stores/components/store-card.tsx`, los dos `Link` overlay de la tarjeta (variante con menú, línea ~240, y variante sin menú, línea ~333) usan `/stores/<sub>/operations` cuando el rol no es `EMPLOYEE`. El empleado queda con `/stores/<sub>`.

**Otros enlaces a la raíz de la tienda (no tocados):**
- `features/stores/components/stores-grid.tsx:57`: atajo de teclado (1 a 5) hace `router.push('/stores/<sub>')` para cualquier rol.
- `features/employees/components/invitation-accept-form.tsx:42`: tras aceptar invitación (siempre empleado, no aplica).
- `features/stores/components/create-store-form/create-store-form-content.tsx:119`: tras crear tienda (dueño; online, no afecta).
- `features/stores/components/branch-detail-actions-card.tsx:24` y `store-not-found.tsx:14`: dentro de la tienda, no del dashboard.

**Pendiente para 2b/3:** precarga de la página de inicio del empleado; fallback del worker para redirecciones sueltas (devolver la copia de `operations` si el dueño guardado coincide); decidir si el atajo de teclado de `stores-grid.tsx` también va a `/operations` para dueños.
