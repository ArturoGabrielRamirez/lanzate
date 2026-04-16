import { Geist, Geist_Mono } from "next/font/google";
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

import "@/app/globals.css";
import { ProgressBar } from "@/features/global/components/progress-bar/progress-bar";
import { ThemeProvider } from '@/features/layout/components/theme-provider';
import type { LocaleLayoutPropsWithParams, LocaleMetadataProps } from "@/features/layout/types";
import { Toaster } from '@/features/shadcn/components/ui/toaster';
import { Locale, routing } from '@/i18n/routing';

import type { Metadata, Viewport } from "next";


const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export async function generateMetadata({ params }: LocaleMetadataProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata' });

  return {
    title: {
      template: 'Lanzate | %s',
      default: t('defaultTitle'),
    },
    description: t('defaultDescription'),
    alternates: {
      languages: {
        en: '/en',
        es: '/es',
      },
    },
    other: {
      'current-locale': locale,
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LocaleLayoutPropsWithParams) {

  const { locale } = await params;

  setRequestLocale(locale);

  if (!routing.locales.includes(locale as Locale)) {
    notFound();
  }

  const messages = await getMessages({ locale });

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased flex flex-col min-h-dvh relative`}>
        <NuqsAdapter>
          <ProgressBar>
            <ThemeProvider>
              <NextIntlClientProvider messages={messages}>
                {children}
                <Toaster richColors={true} closeButton position="top-center"/>
              </NextIntlClientProvider>
            </ThemeProvider>
          </ProgressBar>
        </NuqsAdapter>
      </body>
    </html>
  );
}
