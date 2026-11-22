'use client';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/features/global/components/dialog/dialog';
import { Input } from '@/features/shadcn/components/ui/input';
import { Label } from '@/features/shadcn/components/ui/label';
import { Textarea } from '@/features/shadcn/components/ui/textarea';
import { updatePublicProfileAction } from '@/features/user-profile/actions/update-public-profile.action';
import { PrivacyToggleRow } from '@/features/user-profile/components/privacy-toggle-row';
import { BIO_MAX_CHARS } from '@/features/user-profile/constants';
import type { EditProfileDialogProps, EditProfileInput } from '@/features/user-profile/types';

export function EditProfileDialog({ user }: EditProfileDialogProps) {
  const t = useTranslations('userProfile.editDialog');
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Controlled form state — initialized from current user values
  const [displayName, setDisplayName] = useState(user.displayName ?? '');
  const [profileBio, setProfileBio] = useState(user.profileBio ?? '');
  const [location, setLocation] = useState(user.location ?? '');
  const [profileIsPublic, setProfileIsPublic] = useState(user.profileIsPublic);
  const [showActivity, setShowActivity] = useState(user.showActivity);
  const [showLocation, setShowLocation] = useState(user.showLocation);
  const [showLikedProducts, setShowLikedProducts] = useState(user.showLikedProducts);
  const [showComments, setShowComments] = useState(user.showComments);

  const bioCharsRemaining = BIO_MAX_CHARS - profileBio.length;
  const bioOverLimit = bioCharsRemaining < 0;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (bioOverLimit) return;

    const formData: Partial<EditProfileInput> = {
      displayName: displayName.trim() || undefined,
      profileBio: profileBio.trim() || undefined,
      location: location.trim() || undefined,
      profileIsPublic,
      showActivity,
      showLocation,
      showLikedProducts,
      showComments,
    };

    startTransition(async () => {
      const result = await updatePublicProfileAction(formData);
      if (result.hasError) {
        toast.error(result.message ?? t('updateError'));
      } else {
        toast.success(t('successToast'));
        setOpen(false);
      }
    });
  }

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" startIcon={<Pencil className="h-3.5 w-3.5" />}>
          {t('triggerButton')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
        <DialogBody>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* displayName */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-displayName">{t('displayNameLabel')}</Label>
              <Input
                id="edit-displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t('displayNamePlaceholder')}
                maxLength={100}
                disabled={isPending}
              />
            </div>

            {/* profileBio */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-profileBio">{t('bioLabel')}</Label>
              <Textarea
                id="edit-profileBio"
                value={profileBio}
                onChange={(e) => setProfileBio(e.target.value)}
                placeholder={t('bioPlaceholder')}
                rows={4}
                disabled={isPending}
                className={bioOverLimit ? 'border-destructive' : undefined}
              />
              <p
                className={`text-xs text-right ${bioOverLimit ? 'text-destructive' : 'text-muted-foreground'}`}
              >
                {profileBio.length} / {BIO_MAX_CHARS}
              </p>
            </div>

            {/* location */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-location">{t('locationLabel')}</Label>
              <Input
                id="edit-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t('locationPlaceholder')}
                maxLength={100}
                disabled={isPending}
              />
            </div>

            {/* Privacy toggles */}
            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <p className="text-sm font-semibold">{t('privacyLabel')}</p>

              <PrivacyToggleRow
                id="edit-profileIsPublic"
                label={t('profilePublicLabel')}
                description={t('profilePublicDescription')}
                checked={profileIsPublic}
                onCheckedChange={setProfileIsPublic}
              />
              <PrivacyToggleRow
                id="edit-showActivity"
                label={t('showActivityLabel')}
                description={t('showActivityDescription')}
                checked={showActivity}
                onCheckedChange={setShowActivity}
              />
              <PrivacyToggleRow
                id="edit-showLocation"
                label={t('showLocationLabel')}
                description={t('showLocationDescription')}
                checked={showLocation}
                onCheckedChange={setShowLocation}
              />
              <PrivacyToggleRow
                id="edit-showLikedProducts"
                label={t('showLikesLabel')}
                description={t('showLikesDescription')}
                checked={showLikedProducts}
                onCheckedChange={setShowLikedProducts}
              />
              <PrivacyToggleRow
                id="edit-showComments"
                label={t('showCommentsLabel')}
                description={t('showCommentsDescription')}
                checked={showComments}
                onCheckedChange={setShowComments}
              />
            </div>

            <DialogFooter className="pt-2">
              <CancelButton
                type="button"
                onClick={() => setOpen(false)}
                disabled={isPending}
                label={t('cancelButton')}
              />
              <Button type="submit" disabled={isPending || bioOverLimit} isLoading={isPending}>
                {t('saveButton')}
              </Button>
            </DialogFooter>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
