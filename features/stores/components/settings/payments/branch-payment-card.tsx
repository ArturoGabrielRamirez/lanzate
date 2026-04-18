'use client';

import { CreditCard } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { EditBranchPaymentMethodsDialog } from '@/features/stores/components/edit-branch-payment-methods-dialog';
import { PaymentMethodBadge } from '@/features/stores/components/payment-method-badge';
import type { BranchPaymentCardProps } from '@/features/stores/types/components';

export function BranchPaymentCard({ branch, storeId }: BranchPaymentCardProps) {
    const t = useTranslations('store.settings.payments.branchMethods');
    const tMethods = useTranslations('store.create.branch.steps.paymentMethods');
    const methodCount = branch.paymentMethods.length;

    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={
                    <div className="flex items-center gap-2 flex-wrap">
                        <span>{branch.name}</span>
                        {branch.isMain && (
                            <span className="text-xs font-normal text-primary bg-primary/10 rounded-full px-2 py-0.5">
                                {t('mainBranch')}
                            </span>
                        )}
                        <span className="text-xs font-normal text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                            {methodCount === 0
                                ? t('noMethods')
                                : t('methodCount', { count: methodCount })}
                        </span>
                    </div>
                }
                icon={
                    <span className="rounded-full p-1.5 block bg-primary/30">
                        <CreditCard className="size-4 text-primary" />
                    </span>
                }
                action={
                    <EditBranchPaymentMethodsDialog
                        branchId={branch.id}
                        storeId={storeId}
                        trigger={
                            <Button variant="outline" size="sm">
                                {t('configure')}
                            </Button>
                        }
                    />
                }
            />

            {methodCount > 0 && (
                <BaseCardContent className="pt-0">
                    <div className="flex flex-wrap gap-2">
                        {branch.paymentMethods.map((method) => (
                            <PaymentMethodBadge key={method.id} method={method} tMethods={tMethods} />
                        ))}
                    </div>
                </BaseCardContent>
            )}
        </BaseCard>
    );
}
