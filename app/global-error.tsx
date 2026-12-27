"use client"

import type { RouteErrorProps } from "@/features/global/types/route-error.types"

/**
 * Last resort: replaces the root layout when it fails, so it has no providers, translations
 * or global styles. Kept plain and bilingual on purpose.
 */
export default function GlobalError({ error, retry }: RouteErrorProps) {
  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#1a1614",
          color: "#f5f0ec",
        }}
      >
        <div style={{ maxWidth: 360, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>Algo salió mal / Something went wrong</h1>
          {error.digest && <p style={{ fontSize: 12, opacity: 0.6, margin: "0 0 16px" }}>{error.digest}</p>}
          {/* Exception: this page replaces the root layout when it fails, so there are no providers, theme or styles to build a Button from */}
          <button
            type="button"
            onClick={() => retry()}
            style={{ padding: "8px 16px", borderRadius: 6, border: "1px solid #ff6b45", background: "transparent", color: "#ff6b45", cursor: "pointer" }}
          >
            Reintentar / Retry
          </button>
        </div>
      </body>
    </html>
  )
}
