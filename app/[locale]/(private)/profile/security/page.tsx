import { SecurityPageContent } from '@/features/auth/components';
import { requireAuth } from '@/features/auth/utils';

export default async function ProfileSecurityPage() {
  const { authUser } = await requireAuth();

  const hasPasswordIdentity = authUser.identities?.some(
    (identity) => identity.provider === 'email'
  ) ?? false;

  return <SecurityPageContent hasPasswordIdentity={hasPasswordIdentity} />;
}
