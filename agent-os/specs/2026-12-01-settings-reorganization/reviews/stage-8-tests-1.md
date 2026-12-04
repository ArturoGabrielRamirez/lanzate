# Etapa 8, tests, vuelta 1 (2026-12-03)

**Resultado: LISTO.** Sin hallazgos bloqueantes. Estado de la etapa: `lista para QA manual`.

## Tests escritos (115 casos nuevos en 5 archivos)

| Archivo | Casos |
|---|---|
| `__tests__/features/whatsapp-bot/components/whatsapp-connect-card.test.tsx` (21) | sin número no renderiza; en es y en: título, bajada, "Link directo", "Copiar link", link directo visible, aria-label del QR con el subdominio y del botón, copiar (mock solo de `navigator.clipboard`: escribe el link y muestra "¡Copiado!"/"Copied!"), sin cuota no hay contador; contador 0/1/2/37 en es y en (0 y 2 other, 1 one); literales viejos en es |
| `__tests__/features/stores/components/settings/appearance-page-content.test.tsx` (8) | es y en: título, bajada, Nuevo tema/New theme, Escritorio/Desktop, Móvil/Mobile; los botones de vista siguen alternando el contenedor móvil; "Nuevo tema" abre el diálogo; literales es viejos y en sin español |
| `__tests__/features/stores/components/settings/store-themes-manager.test.tsx` (19) | es y en: "Temas guardados"; activar ok/error; duplicar ok/error; borrar ok/error (con diálogo localizado) con los textos de messages; el nombre del duplicado es `${name} (copia)` en es y en y copia los campos del tema; literales es viejos. Mock solo de las 3 acciones y sonner |
| `__tests__/features/stores/appearance-page-metadata.test.tsx` (3) | `generateMetadata`: es ("Apariencia" / "Personalizá el aspecto visual de tu storefront"), en (de messages), y que la descripción meta no es la de la tarjeta. `createTranslator` sobre los messages reales |
| `__tests__/features/stores/appearance-whatsapp-messages.test.ts` (64) | mismas claves es/en, no vacías y mismos placeholders en `store.settings.appearance.*` (con `toasts.*`) y `store.settings.general.whatsapp.*`; claves hermanas intactas; 18 literales en español idénticos a los de antes (más QR con subdominio y el plural 0/1/2 que cubren los 22); el inglés no copia el español |

Notas: `render-with-intl` monta en español, así que para inglés se envolvió con `NextIntlClientProvider` (como `store-basic-info-card.test.tsx`). Las acciones de temas se simulan también en `AppearancePageContent` solo para no llegar a la capa de base. El QR registra un error capturado porque happy-dom no tiene contexto 2D; el test silencia `console.error` en ese archivo.

## Corridas (cada archivo en su proceso, `bun test <archivo>`)

Los filtros del estándar listaron solo archivos `.test.ts(x)`, ninguno `.integration.`. No se corrió nada contra la base ni `bun run test` completo.

- Nuevos: 21 + 8 + 19 + 3 + 64 pass, 0 fail.
- Regresión: `whatsapp-connect-card-skeleton` 2, `general-settings-content` 8, `-fetcher` 8, `-skeleton` 4, `store-basic-info-messages` 22, `store-paused-messages` 29, `store-settings-labels-messages` 66, `settings-shipping-constants-messages` 10, `global/messages-parity` 5, `marketplace/account-dashboard-messages-parity` 6, `legal-settings-page` 2, `payments-page` 10: todo pass.
- `bunx tsc --noEmit`: sin errores en los archivos nuevos.
- `bunx eslint` sobre los 5 archivos: limpio.
- dbtests: no aplican a esta etapa.

## Hallazgos

Ninguno nuevo. Siguen anotados sin arreglar: import sin uso `StoreThemesManagerHandle` en `store-themes-manager.tsx:21` (menor, preexistente) y `${theme.name} (copia)` sin localizar a propósito (el test lo fija).

## Pasos de prueba manual

Requisito: servidor levantado, tienda con permiso de edición (dueño, o empleado con `can_manage_store`). Cambiar idioma en Perfil.

**A. Apariencia en español** (`/es/stores/<subdominio>/settings/appearance`)
1. Pestaña del navegador: "Apariencia". Botones "Nuevo tema", "Escritorio", "Móvil".
2. "Móvil": la vista previa se angosta; "Escritorio": vuelve.
3. "Nuevo tema": se abre el editor; crear un tema. Aparece en "Temas guardados".
4. "Activar" otro tema: aviso verde "Tema activado en el storefront"; la tarjeta pasa a "Activo".
5. "Duplicar": aviso "Tema duplicado"; aparece "<nombre> (copia)".
6. "Eliminar": confirmación con el nombre; confirmar: aviso "Tema eliminado". Borrar el activo: el primero queda activo.
7. Errores: con el navegador en modo avión (DevTools, Network, Offline) probar Activar, Duplicar y Eliminar: avisos rojos "Error al activar/duplicar/eliminar el tema" (el texto exacto puede variar si el navegador corta antes de la acción; anotar lo que se vea).
8. Sin ningún tema (tienda nueva): sale el estado vacío "Sin temas configurados".

**B. Apariencia en inglés** (cambiar el idioma en Perfil, abrir `/en/...`)
1. Pestaña: "Appearance". Botones "New theme", "Desktop", "Mobile"; título "Saved themes".
2. Repetir activar, duplicar, borrar: "Theme activated on the storefront", "Theme duplicated", "Theme deleted".
3. Duplicar en inglés: el nombre nuevo sigue siendo "<nombre> (copia)" (no cambia de idioma).
4. Offline: "Could not activate/duplicate/delete the theme".

**C. Tarjeta de WhatsApp en General** (`/<idioma>/stores/<subdominio>/settings/general`; solo se ve si `NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER` está definida)
1. Español: "Navi en WhatsApp", bajada, QR dibujado, "Link directo" con la dirección, botón "Copiar link".
2. "Copiar link": el botón pasa a "¡Copiado!" unos 2 segundos y vuelve. Pegar en otra pestaña: es el link de WhatsApp con el subdominio.
3. Contador: con cuota 1 restante "1 mensaje restante este mes"; con 0 "0 mensajes restantes este mes"; con más de 1 el plural.
4. Inglés: "Navi on WhatsApp", "Direct link", "Copy link", "Copied!", "1 message left this month" / "N messages left this month".
5. Lector de pantalla o inspeccionar: el QR tiene aria-label con el subdominio; el botón "Copiar link de WhatsApp" / "Copy WhatsApp link".
6. Sin la variable de entorno: la tarjeta no aparece (ni su esqueleto).

**D. Visual y dispositivos**
1. Celular o ventana angosta: Apariencia (botones, tarjetas de tema, diálogo como panel inferior) y la tarjeta de WhatsApp (QR arriba, link y botón debajo) sin cortes de texto, también en inglés (textos más largos).
2. Escanear el QR con el teléfono: abre WhatsApp con el mensaje esperado.
3. Sin conexión: recargar General sin red muestra la pantalla de error del navegador, no una tarjeta rota; volver a conectar y recargar.
