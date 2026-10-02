import { redirect } from 'next/navigation';

import type { OperationsExpiryPageProps } from '@/features/product-expiry/types';

export default async function ExpiryRedirectPage({ params }: OperationsExpiryPageProps) {
  const { locale, subdomain } = await params;
  redirect(`/${locale}/stores/${subdomain}/operations/expiry`);
}
