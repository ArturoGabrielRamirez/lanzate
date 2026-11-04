import { notFound } from 'next/navigation';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';

import { LocaleProviders } from '@/features/layout/components/locale-providers';
import type { LocaleLayoutPropsWithParams, LocaleMetadataProps } from "@/features/layout/types";
import { type Locale, routing } from '@/i18n/routing';

import type { Metadata } from "next";

export async function generateMetadata({ params }: LocaleMetadataProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata' });

  const title = t('defaultTitle');
  const description = t('defaultDescription');
  const ogImage = {
    url: '/meta/lanzate-og-1200x6282x.png',
    width: 2400,
    height: 1256,
    alt: title,
  };

  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://lanzate.app'),
    title: {
      template: 'Lanzate | %s',
      default: title,
    },
    description,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: '/en',
        es: '/es',
      },
    },
    openGraph: {
      type: 'website',
      url: `/${locale}`,
      siteName: 'Lanzate',
      locale: locale === 'es' ? 'es_ES' : 'en_US',
      title,
      description,
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage.url],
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

  return <LocaleProviders messages={messages}>{children}</LocaleProviders>;
}
