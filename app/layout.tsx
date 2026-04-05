/**
 * Root layout - redirects to locale-specific layout.
 *
 * This file exists only to satisfy Next.js App Router requirements.
 * The actual layout logic is in app/[locale]/layout.tsx.
 *
 * The middleware (proxy.ts) will handle redirecting users to the
 * appropriate locale-specific route (e.g., /es or /en).
 */
import { Geist, Geist_Mono } from "next/font/google";
import type { AppLayoutProps } from '@/features/layout/types'

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export default function RootLayout({ children }: AppLayoutProps) {
  return (
    <html suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased flex flex-col min-h-dvh relative`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
