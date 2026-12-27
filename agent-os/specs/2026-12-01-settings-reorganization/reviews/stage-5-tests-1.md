# Etapa 5: tests, vuelta 1 (2026-12-03)

**Resultado:** todo pasa. Estado de la etapa: `lista para QA manual`.

## Tests escritos
| Archivo | Casos |
|---|---|
| `__tests__/features/stores/mp-account-page.test.tsx` (10) | sin acceso y tienda borrada: `notFound()`, sin leer la conexión; empleado sin permiso y empleado con `can_manage_store`: `StoreAccessDenied` (solo dueño), sin leer la conexión ni montar saldo o pagos; conectado: saldo y pagos de la tienda, sin aviso, "Volver a Cobros" a `settings/payments`, sin `PaymentsMercadoPagoConnectSection` ni tarjeta; no conectado (sin fila, `NEEDS_REAUTH`, `DISCONNECTED`): aviso, enlace "Ir a Cobros" y "Volver a Cobros" a `settings/payments`, sin saldo ni pagos |
| `__tests__/features/stores/payments-page.test.tsx` (7) | sin acceso y borrada: `notFound()`; empleado sin `can_manage_store`: `StoreAccessDenied` y nada montado; dueño: sección de MP con `isOwner` verdadero y `storeId`/`subdomain`/`locale`; empleado con `can_manage_store`: entra y `isOwner` falso; la tarjeta de MP va antes de los medios de pago; siguen envío, mínimos y plazos |
| `__tests__/features/marketplace/payments-mercadopago-connect-section.test.tsx` (4) | no dueño: aviso "solo dueño" y la acción de MP no se llama; dueño: tarjeta con el estado de su tienda; `NEEDS_REAUTH` llega a la tarjeta; lectura fallida: no muestra nada |
| `__tests__/features/stores/payment-method-config-dialog-mp-link.test.tsx` (5) | "Conectar" va a `/es/stores/<sub>/settings/payments` (y no contiene `mp-account`); conectado: sin aviso; conexión desconocida: sin aviso; sin `subdomain` en la ruta: aviso sin enlace; otro medio de pago: sin aviso |
| `__tests__/features/marketplace/account-dashboard-messages-parity.test.ts` (6) | `backToPayments`, `notConnected`, `goToPayments` existen en es y en, con texto, distintos entre idiomas; nombran Cobros/Payments; mismo conjunto de claves bajo `accountDashboard`; conviven con las anteriores |

Estilo copiado de `balance-page-guard.test.tsx` y `cash-shift-print-page.test.tsx`: la página se llama como función (`await Page({ params })`) y el elemento se renderiza con `render-with-intl`. Las secciones asíncronas de servidor se reemplazan por marcadores.

Notas de método:
- No se mockea `next-intl`, `nuqs` ni `@/i18n/navigation`. Sí se reemplaza `next-intl/server` por `createTranslator` sobre los mensajes reales (es lo que hacen los tests de páginas del repo: `getTranslations` no corre fuera de una request de Next). `@/features/auth/utils` va con `mockBarrelExports`.
- El diálogo usa `useParams`: se da el parámetro con `PathParamsContext.Provider` (sin mockear `next/navigation`). Hizo falta definir `requestAnimationFrame`/`cancelAnimationFrame` en el test (happy-dom no los trae; mismo parche que `activity-log-list.test.tsx`).
- El caso "Conectar" falla contra el código anterior (`mp-account`) por construcción: asserta el `href` completo.

## Corridas (cada archivo en su proceso, `bun test <archivo>`; sin filtros, listados a mano)
Nuevos: 10, 7, 4, 5 y 6 casos, todos pasan.
Regresión (todos pasan): `mp-account-dashboard.test.tsx` (6), `mp-dynamic-qr-block.test.tsx` (5), `branch-payment-methods.ui.test.ts` (8), `payment-methods-collection-gap.test.ts` (6), `payment-methods-summary-cues.test.ts` (3), `features/stores/__tests__/config-dialog-components.test.ts` (14), `legal-settings-page.test.tsx` (2), `store-floating-nav-config.test.tsx` (12).
No se corrió ningún `*.integration.*`, `*.pos-integration.*` ni `*.dbtest.ts`; `TEST_DATABASE_URL` no está definida: dbtests no hay en esta etapa (no tocó transacciones).
`bunx tsc --noEmit`: sin errores en los archivos de test nuevos. `bunx eslint` sobre los 5: limpio (se corrigió el orden de imports y un marcador de componente).

## Hallazgos
Ninguno bloqueante. El código de la etapa se comporta como pide `tasks.md`.
- Informativo (ya anotado en la revisión): `mp-account` con `NEEDS_REAUTH` dice "no está conectado"; el test lo fija como comportamiento esperado.
- No cubierto por tests (ver prueba manual): visual, el flujo OAuth, el aviso `?mp_connected=1` en Cobros (lo lee `mercadopago-connect-card.tsx`, componente cliente no tocado), y los enlaces de la lista 5.4 (solo lectura, sin cambios).

## Prueba manual
Usuarios: **dueño**; **empleado A** con `can_manage_store`; **empleado B** sin `can_manage_store`.

**Sin cuenta de Mercado Pago (se puede hacer ya)**
1. Dueño, `/es/stores/<tienda>/settings/payments`: la tarjeta de Mercado Pago aparece arriba de "Medios de pago". Abajo siguen envío, mínimos con impuesto y plazos de reserva (salen en la etapa 6b).
2. Empleado A en esa misma ruta: ve el aviso "Configuración exclusiva del propietario" en lugar de la tarjeta y el resto de la pantalla normal. Empleado B: pantalla de acceso denegado.
3. Con la tienda **sin conexión**, dueño en `.../settings/payments/mp-account` (a mano): se ve "Volver a Cobros", el aviso amarillo "Mercado Pago no está conectado..." con "Ir a Cobros", y **no** hay saldo ni pagos ni tarjeta. Los dos enlaces llevan a Cobros. Revisar que el enlace "Volver" quede a la izquierda (no estirado) y el aviso no se vea cortado, en escritorio y en móvil.
4. Empleado A en `mp-account`: acceso denegado (solo dueño).
5. Configuración → Sucursales (crear o editar) → medios de pago → Mercado Pago con la tienda sin conexión: sale el aviso y "Conectar" lleva a `settings/payments` (ver la tarjeta arriba).
6. Idioma inglés (Perfil): en `mp-account` se lee "Back to Payments", "Mercado Pago is not connected..." y "Go to Payments".
7. Estado `NEEDS_REAUTH` (si hay una tienda de prueba con ese estado): en Cobros, la tarjeta muestra el pedido de reconectar; en `mp-account` el aviso "no está conectado" con enlace a Cobros.

**Requiere cuenta de prueba de Mercado Pago (vendedor de prueba; no usar la cuenta real)**
8. Dueño, Cobros, "Conectar": completa el OAuth con el usuario de prueba y vuelve a **Cobros** (no a `mp-account`) con el aviso "Conectado" (`?mp_connected=1`). Recargar: el aviso no debería quedar pegado de forma rara.
9. Con la conexión hecha: "Ver cuenta" abre `mp-account` con saldo y pagos recientes, **sin** la tarjeta de conexión; "Volver a Cobros" regresa. El diálogo de medios de pago de una sucursal ya no muestra el aviso.
10. Desconectar desde la tarjeta en Cobros: la tarjeta pasa a "no conectado". Abrir `mp-account` a mano: aviso con enlace a Cobros.
11. Cancelar o denegar el OAuth en Mercado Pago: vuelve a Cobros con el aviso de error (`?mp_error=...`), sin quedar conectado.
12. Reconexión: con una conexión vencida (`NEEDS_REAUTH`), el banner de reconexión (`mp-reauth-alert-banner`, `operations/(home)`) y el correo apuntan a Cobros; reconectar con el usuario de prueba lo deja `CONNECTED`.
13. No se puede probar sin la cuenta de prueba: el saldo y los pagos recientes reales, y el correo de "necesita reconectar".

**Otros dispositivos / sin conexión**
14. Móvil o ventana angosta: Cobros con la tarjeta arriba y `mp-account` sin desbordes.
15. Modo avión en el navegador, estando en Cobros: tocar "Conectar" o "Ver cuenta" no debe romper la página (queda sin navegar o muestra el error del navegador); al volver la conexión funciona. Es una pantalla de servidor: no hay modo sin conexión propio.
