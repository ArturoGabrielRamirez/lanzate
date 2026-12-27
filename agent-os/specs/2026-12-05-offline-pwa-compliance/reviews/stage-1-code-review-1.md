# Revisión de código: etapa 1 (manifest e instalación), vuelta 1

Veredicto: **LISTO** (sin bloqueantes ni importantes). Estado de la etapa: `en tests`.

Comprobado: `bunx tsc --noEmit` sin errores; `bunx eslint` sobre los archivos tocados y `features/offline` sin avisos.

## Qué se verificó
- Manifest (`app/manifest.webmanifest/route.ts`): campos de 10.3, `application/manifest+json`, sin texto traducible, tres íconos (192 y 512 `any`, 512 `maskable`). Solo se enlaza desde `(private)/layout.tsx`; `app/layout.tsx` no tiene `manifest` (grep). La tienda pública no cambia.
- `proxy.ts`: el string `sw\.js|manifest\.webmanifest` queda como `sw\.js|manifest\.webmanifest` en la regex; el resto del matcher intacto. El test existente `__tests__/features/auth/store-session/proxy-matcher.test.ts` sigue cubriendo el resto (el nuevo lo escribe el tester).
- PNG abiertos: 192 y 512 se leen bien (logo blanco sobre coral, esquinas redondeadas transparentes); el maskable es a sangre completa con el logo dentro de la zona segura.
- `user-avatar-menu.tsx`: `handleLogout`, el tour, el soporte y el resto del menú no cambiaron (diff). El diálogo de iPhone está fuera del `DropDrawer`, correcto porque el menú se desmonta al cerrar.
- `use-install-prompt.ts`: el almacén de módulo solo toca `window` dentro de `typeof window !== 'undefined'`; en el servidor y en la hidratación se usa `getServerSnapshot` (`SERVER_STATE`), sin efectos de lado.
- Textos: `offline.install.*` en es y en con las mismas claves; sin texto escrito a mano en los componentes (salvo `appleWebApp.title: 'Lanzate'`, que pide el spec). Componentes globales (`Dialog`, `Item`, `ActionButton`, `DropDrawerItem`).

## Observaciones menores (no bloquean)
1. **Verificación pendiente de la tarea 2:** nadie corrió `bun run build` para confirmar que `app/manifest.webmanifest/route.ts` no choca con la convención de metadata de Next. Hacerlo en la prueba manual (paso 1); si choca, el plan ya prevé `app/pwa/manifest/route.ts`.
2. `beforeinstallprompt` se captura al cargar el módulo, que entra con el menú de usuario en el shell privado: si el evento dispara antes de que cargue ese chunk, se pierde (el botón no aparece en esa visita). Aceptable para esta etapa; si se ve en la prueba manual, capturarlo desde un componente montado antes.
3. `user-avatar-menu.tsx`: el contenido del fragmento `<>` quedó sin reindentar (lo acepta prettier/eslint); conviene reindentar cuando alguien más toque ese archivo.
4. `theme_color` `#F96C4A` está duplicado (ruta del manifest y `viewport`). Decisión anotada en `spec.md` ("Lo que cambió al implementar"); si más adelante se centraliza, una constante en `features/offline/constants/`.
5. En iOS el ítem del menú se muestra siempre que no esté instalada, incluso en Chrome iOS: es lo que pide 4.11 (el texto `iosOtherBrowser` lo cubre).

## Documentación actualizada
- `tasks.md`: casillas ya marcadas, `Estado: en tests`.
- `spec.md`: nueva sección "Lo que cambió al implementar" (theme_color).
- `agent-os/refactor-log.md`: sin fila (los componentes nuevos componen globales, no reemplazan ninguno). Sin notas de `audits/` ni `docs/` que cambiar.
