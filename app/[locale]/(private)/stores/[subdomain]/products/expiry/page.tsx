import { redirect } from 'next/navigation';

export default async function ExpiryRedirectPage({
  params,
}: {
  params: Promise<{ locale: string; subdomain: string }>;
}) {
  const { locale, subdomain } = await params;
  redirect(`/${locale}/stores/${subdomain}/operations/expiry`);
}
