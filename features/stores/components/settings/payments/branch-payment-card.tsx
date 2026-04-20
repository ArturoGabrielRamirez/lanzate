'use client';

import { Store } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { EditBranchPaymentMethodsDialog } from '@/features/stores/components/edit-branch-payment-methods-dialog';
import { PaymentMethodBadge } from '@/features/stores/components/payment-method-badge';
import type { BranchPaymentCardProps } from '@/features/stores/types/components';
import { Link } from '@/i18n/navigation';

export function BranchPaymentCard({ branch, storeId, subdomain }: BranchPaymentCardProps) {
    const t = useTranslations('store.settings.payments.branchMethods');
    const tMethods = useTranslations('store.create.branch.steps.paymentMethods');
    const methodCount = branch.paymentMethods.length;

    return (
        <Item
            variant="default"
            rounded="md"
            grainy
            icon={
                <Avatar shape="square" size="sm">
                    <Store className="size-4 text-primary" />
                </Avatar>
            }
            label={
                <div className="flex items-center gap-2 flex-wrap">
                    <Link
                        href={`/stores/${subdomain}/operations/branches/${branch.id}`}
                        className="font-medium hover:underline"
                    >
                        {branch.name}
                    </Link>
                    {branch.isMain && (
                        <span className="text-xs font-normal text-primary bg-primary/10 rounded-full px-2 py-0.5">
                            {t('mainBranch')}
                        </span>
                    )}
                </div>
            }
            description={
                <div className="flex flex-col gap-2">
                    <span>{methodCount === 0 ? t('noMethods') : t('methodCount', { count: methodCount })}</span>
                    {methodCount > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {branch.paymentMethods.map((method) => (
                                <PaymentMethodBadge key={method.id} method={method} tMethods={tMethods} />
                            ))}
                        </div>
                    )}
                </div>
            }
            suffix={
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
    );
}
