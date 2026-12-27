'use client';

import { Info, Share, SquarePlus, SquareCheckBig } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ActionButton } from '@/features/global/components/button/action-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';

interface IosInstallInstructionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Safari (iPhone, iPad, Mac) has no install prompt: this shows the three manual steps and warns that the
 * installed app starts without a session (on iPhone it keeps its cookies apart from the browser).
 */
export function IosInstallInstructionsDialog({ open, onOpenChange }: IosInstallInstructionsDialogProps) {
  const t = useTranslations('offline.install');

  const steps = [
    { key: 'step1', icon: <Share />, label: t('iosStep1') },
    { key: 'step2', icon: <SquarePlus />, label: t('iosStep2') },
    { key: 'step3', icon: <SquareCheckBig />, label: t('iosStep3') },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('iosTitle')}</DialogTitle>
          <DialogDescription>{t('iosIntro')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="flex flex-col gap-3 pb-2">
            {steps.map((step, index) => (
              <Item
                key={step.key}
                icon={step.icon}
                label={`${index + 1}. ${step.label}`}
              />
            ))}

            <Item
              rounded="none"
              iconRounded="none"
              padding="sm"
              variant="info"
              icon={<Info />}
              iconVariant="info"
              role="status"
              description={t('iosLoginNote')}
              descriptionClassName="whitespace-normal overflow-visible"
            />

            <Text size="xs" flush>
              {t('iosOtherBrowser')}
            </Text>
          </div>
        </DialogBody>

        <DialogFooter>
          <ActionButton action="close" label={t('close')} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
