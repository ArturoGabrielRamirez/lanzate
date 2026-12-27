# Etapa 1: revisión de código, vuelta 2 (2026-12-05)

Alcance: solo la corrección de `reviews/stage-1-manual-1.md` (captura temprana de `beforeinstallprompt`). Resultado: **LISTO**.

Verificado: `bunx tsc --noEmit` y `bunx eslint` (features/offline y el layout privado) sin errores. `app/layout.tsx` y `app/[locale]/layout.tsx` sin cambios (git status limpio).

## Puntos revisados
- Inserción: `InstallPromptCapture` solo se renderiza en `app/[locale]/(private)/layout.tsx`; la tienda pública no recibe el script (requisito 14). `useServerInsertedHTML` desde un Client Component es el mecanismo documentado en esta versión; la guía `preventing-flash-before-hydration.md` usa script inline con `dangerouslySetInnerHTML`. Los nodos de ese hook se renderizan aparte de la página, así que no aparece la advertencia de React por `<script>`. El ref de una sola vez evita la doble inserción cuando el callback corre en varios flush del streaming. Esto es lectura de docs y código; el comportamiento en el navegador lo confirma la prueba manual.
- Seguridad: el script es una constante fija; solo interpola constantes del módulo. Sin datos de usuario ni entrada externa, sin inyección posible. No hay CSP ni nonce en el proyecto, así que no se bloquea.
- Script: idempotente (`__lanzateInstallCapture`), `preventDefault`, guarda el evento, dispara `lanzate:install-prompt` y `lanzate:app-installed` en `document`, `appinstalled` limpia el evento.
- Hook: al cargar el módulo toma el evento guardado y el flag de instalada (instalada gana sobre el evento), sigue escuchando los avisos y conserva listeners directos como respaldo (el `preventDefault` doble es inocuo). `promptInstall` usa el evento una vez y limpia global y estado. `getServerSnapshot` devuelve `SERVER_STATE`; los efectos de módulo están protegidos por `typeof window`. iOS, Firefox y "ya instalada" sin cambios.

## Observaciones (menores, no bloquean)
1. `install-prompt-capture.tsx` líneas 5-6: doble línea en blanco. Quitar una.
2. Limitación conocida: entrar por una página pública y navegar del lado del cliente al área privada no corre el script. Ya está documentada en `spec.md` ("Lo que cambió al implementar"); el respaldo de listeners del hook cubre el evento solo si llega después de cargar el módulo. Alcanza documentarla; no hace falta cambiar código.

## Documentación
`tasks.md`: Estado en `en tests`. `spec.md` ya tiene la entrada de la corrección. Sin cambios en refactor-log (no hay UI nueva) ni en audits/docs.
