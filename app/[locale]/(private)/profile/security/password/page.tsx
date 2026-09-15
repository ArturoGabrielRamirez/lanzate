import { Suspense } from 'react';

import { ConnectedAccountsContent, SecurityPageContent } from '@/features/auth/components';

export default function ProfileSecurityPasswordPage() {
  return (
    <>
      <Suspense>
        <SecurityPageContent />
      </Suspense>
      <Suspense>
        <ConnectedAccountsContent />
      </Suspense>
    </>
  );
}
