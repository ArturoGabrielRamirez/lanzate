# Spec Requirements: Sale Event Social Share Flyer

## Initial Description

Flyer shareable para eventos de oferta (sale-events) en redes sociales. El comerciante puede generar una imagen/card con el diseño de la tienda (logo, colores, nombre) que muestre los detalles del evento de oferta activo o próximo, para compartir en Instagram, WhatsApp, Facebook, etc. La imagen se genera en el cliente (canvas/html2canvas) o server-side, y el comerciante puede descargarla o compartirla directamente desde el panel admin.

## Requirements Discussion

### First Round Questions

**Q1:** Where is the flyer generator accessible from? Is it only from the event list row actions, or also from the event detail view?
**Answer:** Both. It is accessible from the row actions menu (the MoreHorizontal / kebab menu) with a "Generar flyer" option, and also from the event detail view.

**Q2:** Which event states allow generating a flyer — only RUNNING, or also SCHEDULED and PAUSED?
**Answer:** RUNNING, SCHEDULED, and PAUSED events can all generate a flyer. This allows merchants to prepare and share content in advance before a promotion goes live.

**Q3:** What content should always appear on the flyer, and how should the scope (ALL_PRODUCTS, SPECIFIC_PRODUCTS, BUNDLE) affect what is shown?
**Answer:**
- Always included: Store logo, Store name, Event title, Main offer/discount, Date range, Store URL (e.g. mitienda.lanzate.com).
- Scope SPECIFIC_PRODUCTS with <= 3 products: list product names inline (e.g. "Cerveza + Papas").
- Scope SPECIFIC_PRODUCTS with > 3 products: show "En productos seleccionados".
- Scope BUNDLE: show the bundle name explicitly.
- Fallback if no logo: use a generic placeholder (store initial or icon).
- Long event or combo name (> ~40 chars): truncate with ellipsis or reduce font size dynamically.

**Q4:** Should there be a customizable CTA or tagline? What should the default be?
**Answer:** Yes. An optional "Custom tagline" field in the Dialog. Default value: "¡Aprovéchalo antes que se agote!". Character limit: ~40–50 characters. Store URL is always shown and not customizable.

**Q5:** What image format and dimensions should V1 support?
**Answer:** Square only — 1:1 at 1080×1080px. This covers Instagram feed, Facebook, and WhatsApp/Telegram direct chat. Story format (9:16) is deferred to V2.

**Q6:** Should the image be generated client-side (html2canvas/canvas) or server-side?
**Answer:** Server-side with Satori (@vercel/og). Pipeline: Satori generates SVG → PNG conversion with @resvg/resvg-js (or resvg-wasm). Fonts must be embedded explicitly (woff/ttf); Satori does not use system fonts. Store logo must be at a publicly accessible URL (Supabase Storage public URL) or passed as buffer if the bucket is private.

**Q7:** What is the API contract for the generation endpoint?
**Answer:**
- Endpoint: POST /api/events/[id]/flyer
- Body: `{ tagline?: string }`
- Response: PNG binary (Content-Type: image/png), or base64 for in-Dialog preview before downloading.
- No cache in V1: generated on-demand per request.
- Basic rate limit per authenticated merchant session to prevent abuse.

**Q8:** What sharing actions should be available, and how should sharing work across devices?
**Answer:**
- "Descargar" button: always available, saves the PNG file.
- "Compartir" button: uses Web Share API with real feature detection via `navigator.canShare({ files: [...] })` — not by device type or user-agent. Falls back to download if not supported.
- Informational tip in the Dialog: "Tip: en Instagram Web debés descargar la imagen para subirla a tu feed."

**Q9:** What is explicitly out of scope for V1?
**Answer:** Vertical / story format (9:16), multiple visual themes or aesthetic templates, animation (GIF/Video), scheduled posting, OAuth / auto-posting integrations with Meta, Instagram, or TikTok.

**Q10:** Are there any nice-to-have items that are non-blocking for V1?
**Answer:**
- Analytics event on generate and on share/download (feature adoption tracking).
- Text contrast over image (overlay or gradient) for legibility of discount text when a store logo or background image is present.

### Existing Code to Reference

No similar existing features were explicitly identified by the user for reference. However, the spec writer should investigate:

- The existing `sale-events` feature for the event data model, event list row actions pattern (MoreHorizontal menu), and event detail view layout.
- The `features/global` or `features/store` directories for Dialog/Sheet component patterns used in other admin actions.
- Supabase Storage helpers for resolving public URLs of store logos.
- Any existing rate-limiting middleware or API route patterns to follow for the new endpoint.

### Follow-up Questions

No follow-up questions were needed. All requirements were clear from the first round of answers.

## Visual Assets

### Files Provided

No visual assets provided. The visuals folder was checked and confirmed empty.

### Visual Insights

Not applicable — no visual files were provided.

## Requirements Summary

### Functional Requirements

- Merchants can trigger flyer generation from two entry points: the sale-events list row actions menu ("Generar flyer") and the event detail view.
- Only events in RUNNING, SCHEDULED, or PAUSED state may generate a flyer. DRAFT and ENDED events do not show the option.
- A Dialog opens when the action is triggered. It shows:
  - A preview of the generated flyer (rendered as PNG via the API endpoint, displayed in an `<img>` tag or as base64).
  - An optional "Custom tagline" text input (max ~40–50 characters), pre-filled with "¡Aprovéchalo antes que se agote!".
  - A "Generar" or "Actualizar" button to (re-)generate the flyer when the tagline changes.
  - A "Descargar" button that saves the PNG.
  - A "Compartir" button that invokes the Web Share API if `navigator.canShare({ files: [...] })` returns true; otherwise it falls back to triggering a download.
  - An informational tip: "Tip: en Instagram Web debés descargar la imagen para subirla a tu feed."
- The flyer image is always 1080×1080px (1:1 square), generated server-side.
- Flyer content layout (all mandatory unless noted):
  - Store logo (if missing: placeholder using store initial or generic icon).
  - Store name.
  - Event title (truncated at ~40 chars with ellipsis or reduced font size if long).
  - Main offer / discount value.
  - Date range of the event.
  - Store URL (e.g. mitienda.lanzate.com).
  - Product scope line:
    - SPECIFIC_PRODUCTS ≤ 3 products → list names joined with " + " (e.g. "Cerveza + Papas").
    - SPECIFIC_PRODUCTS > 3 products → "En productos seleccionados".
    - BUNDLE → bundle name (truncated with same rule as event title if long).
    - ALL_PRODUCTS → no extra product line needed (offer applies to everything).
  - Custom tagline (below main offer or at bottom of card).
- The API endpoint `POST /api/events/[id]/flyer` accepts `{ tagline?: string }` in the request body, requires merchant authentication, and returns a PNG binary (`Content-Type: image/png`).
- Basic rate limiting is applied per authenticated merchant session on the flyer endpoint.
- No caching of generated images in V1 — every request generates fresh output.

### Reusability Opportunities

- Sale-events list row actions (MoreHorizontal pattern): investigate `features/sale-events` for the existing actions menu to add "Generar flyer" without creating a new pattern.
- Admin Dialog pattern: reuse the existing Dialog component (shadcn/ui) used in other admin features for the flyer generator modal.
- Supabase Storage URL resolution: reuse any existing helper that resolves public URLs for store assets (logo, etc.).
- API route structure: follow the existing Next.js API route conventions in the project (feature-based file structure, authentication middleware pattern).
- Rate limiting: if any other endpoint already implements rate limiting, reuse or adapt that middleware.

### Scope Boundaries

**In Scope:**
- "Generar flyer" action in the sale-events list row menu and event detail view.
- Dialog with preview, tagline input, download button, and share button.
- Server-side PNG generation at 1080×1080px using Satori + resvg.
- `POST /api/events/[id]/flyer` endpoint with authentication and rate limiting.
- Web Share API with file-based `canShare` feature detection, fallback to download.
- Flyer content: logo (with fallback), store name, event title, offer, date range, store URL, product scope line, tagline.
- Support for event states: RUNNING, SCHEDULED, PAUSED.
- Embedded fonts (woff/ttf) for Satori rendering.
- Informational tip about Instagram Web behavior.

**Out of Scope (deferred to V2 or future):**
- Story / vertical format (9:16).
- Multiple visual themes or aesthetic templates.
- Animation (GIF or video).
- Scheduled social media posting.
- OAuth / auto-posting integrations (Meta, Instagram, TikTok).
- Image caching or CDN delivery of generated flyers.

### Technical Considerations

- **Rendering engine:** Satori (@vercel/og) for JSX-to-SVG, followed by @resvg/resvg-js (or resvg-wasm) for SVG-to-PNG conversion. Both dependencies need to be added to the project.
- **Font embedding:** Fonts must be explicitly loaded and passed to Satori (as woff or ttf buffers). System fonts are not available in the Satori environment. The project's current font(s) should be located in the public or assets directory and loaded server-side.
- **Logo access:** The store logo must be at a publicly accessible URL (Supabase Storage public bucket URL) or loaded as a buffer on the server before being passed to Satori. This may require checking the current storage bucket visibility.
- **API route:** Next.js App Router API route at `app/api/events/[id]/flyer/route.ts` (or equivalent, following project conventions). Must verify the authenticated merchant owns the event before generating.
- **Rate limiting:** Implement per-session rate limiting on the flyer endpoint. Investigate whether the project has existing rate-limit utilities to reuse.
- **Preview in Dialog:** The Dialog can fetch the generated PNG on open (with the default tagline) and re-fetch when the tagline changes (debounced). Response can be received as a Blob URL or base64 data URI for the preview `<img>`.
- **Web Share API:** Use `navigator.canShare({ files: [flyerFile] })` to detect file-sharing capability before showing the "Compartir" button as primary action. The File object must be constructed client-side from the PNG blob.
- **Framework / stack alignment:** Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui Dialog, react-hook-form for the tagline input, yup for validation (tagline max length). No classes — functions only. Component prop types in `types/` directory, not inline.
- **Analytics (nice-to-have, non-blocking):** Fire an analytics event on flyer generation and on each share/download action for feature adoption tracking. Integrate with whatever analytics provider is configured (Vercel Analytics or PostHog).
- **Text contrast (nice-to-have, non-blocking):** Apply a semi-transparent overlay or gradient behind text elements in the Satori layout so that discount and name text remain legible regardless of logo or background image brightness.
