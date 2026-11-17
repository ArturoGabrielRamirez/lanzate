import { Suspense } from 'react';

import { EmailChangePageContent } from '@/features/auth/components/EmailChangePageContent';

export default function ProfileSecurityEmailPage() {
  return (
    <Suspense>
      <EmailChangePageContent />
    </Suspense>
  );
}
