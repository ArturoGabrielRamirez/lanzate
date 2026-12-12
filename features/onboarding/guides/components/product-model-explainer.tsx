'use client';

import { useTranslations } from 'next-intl';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/features/global/components/tabs/tabs';
import { ConceptExplainer } from '@/features/onboarding/guides/components/concept-explainer';

/**
 * Product vs variant in two tabs: a simple product (one variant that Lanzate creates by itself) and a
 * product with variants. Shared by the first-time dialog of "Create product" and by the "?" of step 3,
 * so both say the same thing.
 */
export function ProductModelExplainer() {
  const t = useTranslations('onboarding.guides.productModel');

  return (
    <Tabs defaultValue="simple" className="min-w-0">
      <TabsList>
        <TabsTrigger value="simple">{t('tabSimple')}</TabsTrigger>
        <TabsTrigger value="variants">{t('tabVariants')}</TabsTrigger>
      </TabsList>
      <TabsContent value="simple">
        <ConceptExplainer variant="productSimple" size="compact" />
      </TabsContent>
      <TabsContent value="variants">
        <ConceptExplainer variant="productVariants" size="compact" />
      </TabsContent>
    </Tabs>
  );
}
