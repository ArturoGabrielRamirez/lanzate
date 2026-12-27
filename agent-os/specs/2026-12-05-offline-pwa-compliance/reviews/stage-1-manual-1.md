# Etapa 1: prueba manual, vuelta 1 (2026-12-05)

Resultado de la prueba manual de Horacio (Chrome de escritorio en Windows, `bun run build && bun start`, `http://localhost:3000`).

## Lo que pasó

- Paso 5 (menú de usuario, "Instalar la app"): **la primera vez instaló bien**.
- Después desinstaló la app (también desde Windows). Desde entonces el ítem "Instalar la app" del menú de usuario **no vuelve a aparecer**, aun reiniciando Chrome.
- Chrome **sí** ofrece instalar: aparece el botón de instalar en la barra de direcciones.
- `chrome://web-app-internals` menciona Lanzate; `navigator.getInstalledRelatedApps()` devuelve `[]` (Chrome no la considera instalada).
- DevTools → Application → Manifest: sin errores. Solo dos avisos opcionales ("Richer PWA install UI won't be available on desktop/mobile: add at least one screenshot..."). Nombre Lanzate, id `http://localhost:3000/`, start URL `/dashboard`, display `standalone`, íconos 192/512 bien.

## Diagnóstico (hipótesis del coordinador, a confirmar)

El manifest está bien: Chrome ofrece instalar. Lo que falla es nuestra captura del evento `beforeinstallprompt`.
`features/offline/hooks/use-install-prompt.ts` registra el listener a nivel de módulo, pero ese módulo se evalúa recién cuando carga y se hidrata el chunk del menú de usuario. Después de una instalación previa, Chrome dispara `beforeinstallprompt` apenas carga la página, antes de esa hidratación: el evento se pierde y `InstallAppButton` devuelve `null` (`canPromptInstall` queda en `false`). Es la observación 2 de `stage-1-code-review-1.md`, que resulta ser bloqueante para el camino principal en cuanto el evento llega temprano.

## Qué hay que corregir

Capturar `beforeinstallprompt` (y `appinstalled`) **antes de la hidratación** y que el hook lo lea de ahí:

- un script inline mínimo que se ejecute al parsear la página, solo en el área privada (no en `app/layout.tsx`: la tienda pública no puede cambiar, requisito 14), que guarde el evento en una variable global con nombre propio y avise con un evento del documento si el hook ya está montado;
- `use-install-prompt.ts` toma el evento guardado al iniciar y sigue escuchando los siguientes;
- confirmar en `node_modules/next/dist/docs/` (scripts, `next/script`, estrategias) cuál es la forma correcta en esta versión de Next para inyectar un script temprano solo en un layout que no es el raíz;
- mantener el comportamiento actual: iOS, Firefox y "ya instalada" no cambian; `promptInstall` usa el evento una sola vez.

Los tests de `__tests__/features/offline/install-app-button.*.test.tsx` simulan el evento después de importar el módulo: tienen que seguir pasando y hay que agregar el caso "el evento llegó antes de que se cargara el módulo" (lo hace `feature-tester` en la vuelta siguiente).

## Fuera de esta corrección (no tocar)

- Los avisos de capturas de pantalla del manifest (`screenshots`): son opcionales (UI de instalación enriquecida), no los pide ningún requisito.
