'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import * as yup from 'yup';

import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { InputField } from '@/features/global/components/form';
import { Form } from '@/features/global/components/form/Form';
import { Text } from '@/features/global/components/typography/text/text';
import { updatePublicProfileAction } from '@/features/user-profile/actions/update-public-profile.action';
import { PrivacyToggleRow } from '@/features/user-profile/components/privacy-toggle-row';
import { BIO_MAX_CHARS } from '@/features/user-profile/constants';
import type { EditProfileDialogProps } from '@/features/user-profile/types';
import { useRouter } from '@/i18n/navigation';

interface EditProfileFormValues {
  displayName: string;
  profileBio: string;
  location: string;
  profileIsPublic: boolean;
  showActivity: boolean;
  showLocation: boolean;
  showLikedProducts: boolean;
  showComments: boolean;
}

/** The privacy switches, in the order they show: the form field and its texts. */
const PRIVACY_ROWS = [
  { name: 'profileIsPublic', label: 'profilePublicLabel', description: 'profilePublicDescription' },
  { name: 'showActivity', label: 'showActivityLabel', description: 'showActivityDescription' },
  { name: 'showLocation', label: 'showLocationLabel', description: 'showLocationDescription' },
  { name: 'showLikedProducts', label: 'showLikesLabel', description: 'showLikesDescription' },
  { name: 'showComments', label: 'showCommentsLabel', description: 'showCommentsDescription' },
] as const;

/** The form's values for the person's saved profile (empty texts for what is not set). */
function valuesFor(user: EditProfileDialogProps['user']): EditProfileFormValues {
  return {
    displayName: user.displayName ?? '',
    profileBio: user.profileBio ?? '',
    location: user.location ?? '',
    profileIsPublic: user.profileIsPublic,
    showActivity: user.showActivity,
    showLocation: user.showLocation,
    showLikedProducts: user.showLikedProducts,
    showComments: user.showComments,
  };
}

export function EditProfileDialog({ user, trigger }: EditProfileDialogProps) {
  const t = useTranslations('userProfile.editDialog');
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // The bio limit is the only rule the dialog checks before sending; the server validates the rest.
  const schema = useMemo(
    () =>
      yup.object({
        displayName: yup.string().default(''),
        profileBio: yup.string().max(BIO_MAX_CHARS, t('bioOverLimit', { max: BIO_MAX_CHARS })).default(''),
        location: yup.string().default(''),
        profileIsPublic: yup.boolean().default(false),
        showActivity: yup.boolean().default(false),
        showLocation: yup.boolean().default(false),
        showLikedProducts: yup.boolean().default(false),
        showComments: yup.boolean().default(false),
      }),
    [t],
  );

  const methods = useForm<EditProfileFormValues>({
    resolver: yupResolver(schema) as never,
    mode: 'onChange',
    defaultValues: valuesFor(user),
  });

  // The form keeps the values it was created with: show what is saved every time it opens, and when what
  // is saved changes (after a save the page brings the new profile)
  const savedKey = JSON.stringify(valuesFor(user));
  useEffect(() => {
    if (open) methods.reset(JSON.parse(savedKey) as EditProfileFormValues);
  }, [open, savedKey, methods]);

  const values = useWatch({ control: methods.control });

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="default" size="icon" aria-label={t('triggerButton')} tooltip={t('triggerButton')}>
            <Pencil className="h-4 w-4" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Form<EditProfileFormValues>
            methods={methods}
            formAction={(data) =>
              updatePublicProfileAction({
                // A text left blank is sent blank: the server clears it (undefined would leave the old one)
                displayName: data.displayName.trim(),
                profileBio: data.profileBio.trim(),
                location: data.location.trim(),
                profileIsPublic: data.profileIsPublic,
                showActivity: data.showActivity,
                showLocation: data.showLocation,
                showLikedProducts: data.showLikedProducts,
                showComments: data.showComments,
              })
            }
            successMessage={t('successToast')}
            onSuccess={() => {
              setOpen(false);
              // Bring the saved profile into the page
              router.refresh();
            }}
            footer="dialog"
            submitAction="save"
            contentButton={t('saveButton')}
            cancelLabel={t('cancelButton')}
            onCancel={() => setOpen(false)}
          >
            <InputField
              name="displayName"
              label={t('displayNameLabel')}
              placeholder={t('displayNamePlaceholder')}
              maxLength={100}
            />

            <InputField
              name="profileBio"
              as="textarea"
              label={t('bioLabel')}
              placeholder={t('bioPlaceholder')}
              rows={4}
              description={`${(values.profileBio ?? '').length} / ${BIO_MAX_CHARS}`}
            />

            <InputField
              name="location"
              label={t('locationLabel')}
              placeholder={t('locationPlaceholder')}
              maxLength={100}
            />

            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <Text size="xs" tone="inherit" weight="semibold">{t('privacyLabel')}</Text>
              {PRIVACY_ROWS.map((row) => (
                <PrivacyToggleRow
                  key={row.name}
                  label={t(row.label)}
                  description={t(row.description)}
                  checked={Boolean(values[row.name])}
                  onCheckedChange={(checked) => methods.setValue(row.name, checked, { shouldDirty: true })}
                />
              ))}
            </div>
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
