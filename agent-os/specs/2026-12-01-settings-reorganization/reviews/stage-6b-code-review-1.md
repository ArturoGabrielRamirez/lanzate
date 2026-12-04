# Etapa 6b, revisión de código 1 (2026-12-03)

**Resultado: LISTO** (sin bloqueantes ni importantes; estado de la etapa: `en tests`).

## Verificado

- `bunx tsc --noEmit`: sin errores fuera de `__tests__/`.
- `bunx eslint` sobre los 10 archivos de código: un solo error, `store-admin-sidebar.tsx:95` (`storeId` sin uso). Es preexistente (el archivo no se usa y esa línea no está en el diff).
- Tests unitarios corridos de a uno (ninguno de integración ni contra la base): `cash-registers-menu-visibility`, `keyboard-shortcuts-registry`, `resolve-shortcuts`, `default-floating-nav-config`, `sidebar-products-subnav`, `store-floating-nav-config`, `store-keyboard-shortcuts-ctrl-s`, `cash-registers-list`, `cash-registers-screen`, `account-dashboard-messages-parity`, `store-card-hint`: todos pasan. Solo falla `payments-page.test.tsx` (1 caso).
- N1: las ocho entradas, con grupo y en el orden G V L C E O Q Z; Zona de peligro con `group: ''`; Cobros activa con `subsegment === PAYMENTS` (cubre `mp-account`); sin `SiMercadopago`.
- N2/N3: sin cambios. `store-section-nav.ts:122` filtra con `endsWith('/settings/danger')` y sigue ocultando Zona de peligro a no dueños; `floating-nav-store.config.tsx:127-134` copia solo `label/icon/href/disabled/active`, así que ignora `group`.
- N4 a N7: los tres objetos de etiquetas y `SubNavLabels` coinciden (sin `mpAccount`; con `shipping` y los tres rótulos).
- N8: `useHotkeys('k')` eliminado; `e` nuevo con `activeTab !== 1` como guarda. `activeTab` sale de `segment === 'settings'`, así que el `e` de vencimientos (`segment === 'products'` o contexto de operaciones) y el de Envíos nunca responden juntos.
- N9/N10: barra de abajo y lista de ayuda, en el mismo orden `G V L C E O Q Z`, escritos a mano; `features/global` no importa nada nuevo de `features/stores`.
- N11: `shipping` y `legal` agregados; `use-store-page-header-data.ts` toma las secciones de `getSettingsSubsectionConfig`, no necesita cambios.
- N13: guía actualizada (texto y etiqueta del enlace).
- Claves de `messages`: sin `store.sidebar.mpAccount`, `store.storePageHeader.settingsMpAccount` ni `shortcuts.store.settingsMpAccount` en es ni en; ningún `t()` ni código las referencia (`grep` de `mpAccount|MpAccount` solo trae componentes y servicios de marketplace, que no son claves). Claves nuevas presentes en ambos idiomas: `store.sidebar.shipping|groupStore|groupSales|groupNotices`, `store.storePageHeader.settingsShipping|settingsLegal`, `shortcuts.store.settingsShipping`. `store.analytics.channels.POS` intacta ("Caja / POS" / "POS / Cashier"). Limpieza de "Caja / POS" hecha en `sidebar.pos`, `storePageHeader.settingsPos`, `settings.pos.title` y `cashRegisters.list.mode.configuredIn`.
- `payments/page.tsx`: sin envío ni mínimos y sin imports sin uso; queda MP, medios de pago y plazos de reserva.
- Textos viejos en `__tests__`: `grep` de "Caja / POS", "POS / Register", "Cuenta MP", "Métodos de pago", "Configuración POS" y del atajo `K` no encuentra ninguno que dependa de lo cambiado. El único test desactualizado es `__tests__/features/stores/payments-page.test.tsx` (caso "el resto de las secciones siguen en la página (envío y mínimos salen en la etapa 6b)"), que aún espera envío y mínimos. Lo actualiza el tester.

## Hallazgos

1. **menor** · `features/stores/constants/store-page-header.constants.ts:34` (declarado). `settingsGeneral` sigue en "Configuración general" (es) / "General settings" (en), mientras el menú dice "General". Es la única miga que no repite el nombre del menú; el plan no pedía cambiarla. Propuesta: dejarlo (ya anotado en `spec.md`); si se quiere coherencia total, cambiarlo en una etapa posterior con aviso.
2. **menor** · `messages/es.json` y `en.json`, `store.settings.payments.description` (declarado). Reescrita para no hablar de envío ni de "checkout"; razonable y consistente con el recorte. Anotado en `spec.md`.
3. **menor** · `features/stores/components/store-admin-sidebar.tsx:95`. `storeId` sin uso (error de lint preexistente en un archivo sin uso). Fuera de alcance.

## Preguntas para el usuario

Ninguna.

## Documentación al día

- `tasks.md`: casillas 6b.1 a 6b.12 verificadas; `Estado: en tests`.
- `spec.md`: dos líneas en `## Lo que cambió al implementar` (descripción de Cobros; `settingsGeneral` sin tocar).
- `agent-os/refactor-log.md`: fila de la etapa 6b (primer consumidor de `NavBtn.group`).
- `agent-os/audits/mp-pos-media.md`: nota sobre la salida de "Cuenta MP" del sidebar; `agent-os/audits/mp-integration.md`: "Pagos" pasa a "Cobros". Los demás audits que dicen "Pagos" o "Cuenta MP" son históricos y no se reescriben. `docs/` no nombra ninguno.

## Archivos tocados (por el revisor)

- `agent-os/specs/2026-12-01-settings-reorganization/tasks.md`
- `agent-os/specs/2026-12-01-settings-reorganization/spec.md`
- `agent-os/specs/2026-12-01-settings-reorganization/reviews/stage-6b-code-review-1.md`
- `agent-os/refactor-log.md`
- `agent-os/audits/mp-pos-media.md`
- `agent-os/audits/mp-integration.md`
