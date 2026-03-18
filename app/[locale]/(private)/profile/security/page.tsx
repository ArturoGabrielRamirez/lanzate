import { redirect } from 'next/navigation';

interface SecurityPageProps {
  params: Promise<{ locale: string }>;
}

export default async function ProfileSecurityPage({ params }: SecurityPageProps) {
  const { locale } = await params;
  redirect(`/${locale}/profile/security/password`);
}
