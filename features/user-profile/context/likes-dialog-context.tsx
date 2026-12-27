'use client';

/**
 * Profile Likes Dialog Context
 *
 * The stats card of likes and the "See all" buttons of the Likes tab are in different places of the
 * profile page but open the same dialog: this provider owns it (and its open state) and the two ask it to
 * open, on the products or on the stores. `useProfileLikesDialog` returns null outside the provider.
 */

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { LikesDialog } from '@/features/user-profile/components/likes-dialog';
import type { ProfileLikesDialogProviderProps, ProfileLikesDialogContextValue, PublicLikedSection } from '@/features/user-profile/types';

const ProfileLikesDialogContext = createContext<ProfileLikesDialogContextValue | null>(null);

export function ProfileLikesDialogProvider({ userId, children }: ProfileLikesDialogProviderProps) {
  const [open, setOpen] = useState(false);
  const [section, setSection] = useState<PublicLikedSection>('variants');

  const openLikes = useCallback((target: PublicLikedSection) => {
    setSection(target);
    setOpen(true);
  }, []);

  const value = useMemo(() => ({ openLikes }), [openLikes]);

  return (
    <ProfileLikesDialogContext.Provider value={value}>
      {children}
      <LikesDialog userId={userId} open={open} onOpenChange={setOpen} initialSection={section} />
    </ProfileLikesDialogContext.Provider>
  );
}

export function useProfileLikesDialog(): ProfileLikesDialogContextValue | null {
  return useContext(ProfileLikesDialogContext);
}
