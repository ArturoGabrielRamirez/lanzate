import { Suspense } from 'react';

import { SecurityPageContent } from '@/features/auth/components';

export default function ProfileSecurityPasswordPage() {
  return (
    <Suspense>
      <SecurityPageContent />
    </Suspense>
  );
}
