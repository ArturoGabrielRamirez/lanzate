import { redirect } from 'next/navigation';

interface ExpiryRedirectPageProps {
  params: Promise<{ locale: string; subdomain: string }>;
}

export default async function ExpiryRedirectPage({ params }: ExpiryRedirectPageProps) {
  const { locale, subdomain } = await params;
  redirect(`/${locale}/stores/${subdomain}/operations/expiry`);
}
