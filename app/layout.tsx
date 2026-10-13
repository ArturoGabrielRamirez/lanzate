
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";

import "@/app/globals.css";
import { ThemeProvider } from '@/features/layout/components/theme-provider';
import type { AppLayoutProps } from '@/features/layout/types';

import type { Viewport } from "next";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export default async function RootLayout({ children }: AppLayoutProps) {
  const headersList = await headers();
  const pathname = headersList.get('x-pathname') ?? '';
  const localeMatch = pathname.match(/^\/([a-z]{2})(\/|$)/);
  const lang = localeMatch ? localeMatch[1] : 'es';

  return (
    <html lang={lang} suppressHydrationWarning className="scroll-smooth">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased flex flex-col min-h-dvh relative`}>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
