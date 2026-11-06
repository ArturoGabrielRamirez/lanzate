/**
 * Storefront Home Page
 *
 * Public landing page for a store accessed via subdomain.
 * The shell (header + footer + CSS theme) is provided by layout.tsx.
 * This page only renders the configured home sections via SectionRenderer.
 *
 * Route: /[locale]/s/[subdomain]
 * Accessed as: mystore.localhost:3000 (proxy rewrites)
 *
 * Architecture:
 * - Server Component (fetch + render, no interactivity)
 * - Shell (header/footer/theme) provided by layout.tsx
 * - Home sections are configurable via DEFAULT_HOME_SECTIONS (static for now)
 * - ISR with 1-hour revalidation
 */

import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { SectionRenderer } from '@/features/storefront/components/sections/section-renderer';
import { getStorePublicDataAction } from '@/features/stores/actions';
import type { StorefrontPageProps } from '@/features/stores/types';
import { ROOT_DOMAIN } from '@/features/subdomain/constants/domains';

import type { Metadata } from 'next';

export async function generateMetadata({ params }: StorefrontPageProps): Promise<Metadata> {
  const { subdomain } = await params;
  const t = await getTranslations('storefront');
  const result = await getStorePublicDataAction(subdomain);

  if (result.hasError || !result.payload) {
    return { title: t('meta.storeNotFound'), robots: { index: false, follow: false } };
  }

  const { store } = result.payload;
  const fallbackDesc = t('hero.defaultTitle', { name: store.name });
  const description = store.description ?? fallbackDesc;

  // Derive the OG image: coverImage (landscape) → logoUrl → omit if neither exists
  const ogImageUrl = store.coverImage ?? store.logoUrl ?? null;

  return {
    description,
    openGraph: {
      title: store.name,
      description,
      type: 'website',
      url: `https://${subdomain}.${ROOT_DOMAIN}`,
      siteName: store.name,
      ...(ogImageUrl !== null && {
        images: [{ url: ogImageUrl, width: 1200, height: 630, alt: store.name }],
      }),
    },
    twitter: {
      card: 'summary_large_image',
      title: store.name,
      description,
      ...(ogImageUrl !== null && {
        images: [ogImageUrl],
      }),
    },
    robots: { index: true, follow: true },
  };
}

export default async function StorefrontPage({ params }: StorefrontPageProps) {
  const { subdomain } = await params;

  const storeResult = await getStorePublicDataAction(subdomain);

  if (storeResult.hasError || !storeResult.payload) {
    notFound();
  }

  const { store, homeSections } = storeResult.payload;

  return (
    <main className="flex-1">
      <SectionRenderer
        sections={homeSections}
        store={store}
        storeSubdomain={subdomain}
      />
    </main>
  );
}

// ISR backstop (M28): campaign and product changes regenerate the store on demand, and stock is read live (M25)
export const revalidate = 600;
