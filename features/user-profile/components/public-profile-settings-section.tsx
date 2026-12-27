'use client';

/**
 * PublicProfileSettingsSection
 *
 * Client component rendered within the /profile settings page.
 * Two industrial SettingsSection cards: IDENTIDAD (name, username, bio, location) and
 * VISIBILIDAD (the privacy switches). One save button, in the last card, shown only with changes:
 * - displayName, username, profileBio, location
 * - Privacy toggles: profileIsPublic, showActivity, showLocation,
 *   showLikedProducts, showComments
 *
 * Username uniqueness is checked in real time with a 400ms debounce.
 * Form submission is blocked while the check is in-flight or returns an error.
 *
 * Actions called on submit:
 * - updatePublicProfileAction  — persists all non-username fields
 * - updateUsernameAction        — called only when the username was changed
 */

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { SwitchField } from '@/features/global/components/form';
import { InputField } from '@/features/global/components/form/input-field';
import { Item } from '@/features/global/components/item/item';
import { SettingsSection } from '@/features/global/components/settings-section';
import { checkUsernameAvailabilityAction } from '@/features/user-profile/actions/check-username-availability.action';
import { updatePublicProfileAction } from '@/features/user-profile/actions/update-public-profile.action';
import { updateUsernameAction } from '@/features/user-profile/actions/update-username.action';
import { PUBLIC_PROFILE_VISIBILITY_ROWS } from '@/features/user-profile/constants/public-profile-visibility.constants';
import type {
  PublicProfileSettingsSectionProps,
  PublicProfileVisibilityKey,
} from '@/features/user-profile/types';
import { Link } from '@/i18n/navigation';

export function PublicProfileSettingsSection({
  initialDisplayName,
  initialUsername,
  initialProfileBio,
  initialLocation,
  initialProfileIsPublic,
  initialShowActivity,
  initialShowLocation,
  initialShowLikedProducts,
  initialShowComments,
}: PublicProfileSettingsSectionProps) {
  const t = useTranslations('auth.profile.publicSection');

  // ── Form state ────────────────────────────────────────────────────────────
  // `saved` is the last persisted snapshot: the form is "dirty" when it differs from it.

  const [saved, setSaved] = useState({
    displayName: initialDisplayName ?? '',
    username: initialUsername,
    profileBio: initialProfileBio ?? '',
    location: initialLocation ?? '',
    profileIsPublic: initialProfileIsPublic,
    showActivity: initialShowActivity,
    showLocation: initialShowLocation,
    showLikedProducts: initialShowLikedProducts,
    showComments: initialShowComments,
  });
  const [form, setForm] = useState(saved);

  function setField<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  const { displayName, username, profileBio, location } = form;
  const isDirty = (Object.keys(form) as Array<keyof typeof form>).some((key) => form[key] !== saved[key]);

  // ── Username availability state ───────────────────────────────────────────

  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);

  // Ref to the pending debounce timer so we can cancel it on each keystroke
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isPending, startTransition] = useTransition();

  // ── Debounced username uniqueness check ───────────────────────────────────

  useEffect(() => {
    // No check needed when the username hasn't changed
    if (username === saved.username) {
      setUsernameError(null);
      setIsCheckingUsername(false);
      return;
    }

    // Don't check while the field is too short (schema minimum is 3)
    if (!username || username.length < 3) {
      setUsernameError(null);
      setIsCheckingUsername(false);
      return;
    }

    setIsCheckingUsername(true);
    setUsernameError(null);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Schedule the actual server-action call after 400ms of idle input
    debounceRef.current = setTimeout(async () => {
      try {
        const result = await checkUsernameAvailabilityAction(username);
        setUsernameError(result.hasError ? t('usernameTaken') : null);
      } catch {
        setUsernameError(t('usernameCheckError'));
      } finally {
        setIsCheckingUsername(false);
      }
    }, 400);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [username, saved.username, t]);

  // ── Submit handler ────────────────────────────────────────────────────────

  const isSubmitDisabled = isPending || isCheckingUsername || usernameError !== null;

  function handleSubmit() {
    startTransition(async () => {
      // 1. Persist all non-username public profile fields
      const profileResult = await updatePublicProfileAction({
        displayName: displayName.trim() || undefined,
        profileBio: profileBio.trim() || undefined,
        location: location.trim() || undefined,
        profileIsPublic: form.profileIsPublic,
        showActivity: form.showActivity,
        showLocation: form.showLocation,
        showLikedProducts: form.showLikedProducts,
        showComments: form.showComments,
      });

      if (profileResult.hasError) {
        toast.error(t('updateError'));
        return;
      }

      // 2. Persist the username only when it has changed
      if (username !== saved.username) {
        const usernameResult = await updateUsernameAction(username);

        if (usernameResult.hasError) {
          toast.error(t('usernameUpdateError'));
          return;
        }
      }

      setSaved(form);
      toast.success(t('successToast'));
    });
  }

  // ── Render ────────────────────────────────────────────────────────────────

  const unsavedBadge = isDirty ? <Badge variant="warning">{t('unsaved')}</Badge> : undefined;

  return (
    <>
      <SettingsSection
        tag={t('identityTag')}
        title={t('identityTitle')}
        description={t('identityDescription')}
        status={unsavedBadge}
      >
        <div className="grid grid-cols-1 gap-4 py-2 sm:grid-cols-2">
          <InputField
            label={t('displayNameLabel')}
            placeholder={t('displayNamePlaceholder')}
            value={displayName}
            onChange={(e) => setField('displayName', e.target.value)}
            maxLength={100}
            description={t('displayNameHint')}
          />

          <InputField
            label={t('usernameLabel')}
            placeholder={t('usernamePlaceholder')}
            startText={t('usernamePrefix')}
            value={username}
            onChange={(e) => setField('username', e.target.value)}
            maxLength={30}
            endText={isCheckingUsername ? t('usernameChecking') : undefined}
            description={
              usernameError
                ? <span className="text-destructive">{usernameError}</span>
                : t('usernameHint')
            }
          />

          <div className="sm:col-span-2">
            <InputField
              as="textarea"
              label={t('bioLabel')}
              placeholder={t('bioPlaceholder')}
              value={profileBio}
              onChange={(e) => setField('profileBio', e.target.value)}
              maxLength={500}
              rows={3}
              description={`${profileBio.length} / 500`}
            />
          </div>

          <div className="sm:col-span-2">
            <InputField
              label={t('locationLabel')}
              placeholder={t('locationPlaceholder')}
              value={location}
              onChange={(e) => setField('location', e.target.value)}
              maxLength={100}
            />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        tag={t('visibilityTag')}
        title={t('visibilityTitle')}
        description={t('visibilityDescription')}
        status={unsavedBadge}
        action={
          <Button asChild variant="outline" size="xs">
            <Link href={`/u/${saved.username}`}>{t('viewPublicProfile')}</Link>
          </Button>
        }
        footer={
          isDirty ? (
            <div className="flex justify-end p-3">
              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={isSubmitDisabled}
                isLoading={isPending}
                data-settings-save
              >
                {t('saveButton')}
              </Button>
            </div>
          ) : undefined
        }
      >
        {PUBLIC_PROFILE_VISIBILITY_ROWS.map((row) => (
          <Item
            key={row.key}
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            icon={row.icon}
            iconVariant="primary"
            iconSize="xs"
            iconRounded="control"
            label={t(row.labelKey)}
            description={t(row.descriptionKey)}
            suffix={
              <SwitchField
                hideLabel
                label={t(row.labelKey)}
                checked={form[row.key as PublicProfileVisibilityKey]}
                onCheckedChange={(value) => setField(row.key, value)}
                disabled={isPending}
              />
            }
          />
        ))}
      </SettingsSection>
    </>
  );
}
