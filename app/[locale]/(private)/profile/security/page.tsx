import { Suspense } from 'react';

import { SecurityPageContent } from '@/features/auth/components';

export default function ProfileSecurityPage() {
  return (
    <Suspense>
      <SecurityPageContent />
    </Suspense>
  );
}
