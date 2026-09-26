import { Suspense } from 'react';

import { EmailChangePageContent } from '@/features/auth/components';

export default function ProfileSecurityEmailPage() {
  return (
    <Suspense>
      <EmailChangePageContent />
    </Suspense>
  );
}
