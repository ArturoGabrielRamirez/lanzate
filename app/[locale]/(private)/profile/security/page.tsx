import { redirect } from 'next/navigation';

import { SecurityPageProps } from '@/features/profile/types/components';


export default async function ProfileSecurityPage({ params }: SecurityPageProps) {
  const { locale } = await params;
  redirect(`/${locale}/profile/security/password`);
}
