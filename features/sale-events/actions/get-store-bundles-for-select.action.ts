'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreBundlesForSelectData } from '@/features/sale-events/data';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

export async function getStoreBundlesForSelectAction(subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext || !accessContext.isOwner) {
      throw new Error('errors.store.unauthorized');
    }

    const bundles = await getStoreBundlesForSelectData(accessContext.store.id);

    return formatSuccess('success.saleEvents.bundlesFetched', bundles);
  });
}
