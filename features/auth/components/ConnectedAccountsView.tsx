"use client";

import { Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { unlinkIdentityAction } from "@/features/auth/actions/unlink-identity.action";
import type { ConnectedAccountsViewProps } from "@/features/auth/types/components";
import { Button } from "@/features/global/components/button/button";
import { FacebookLogo, GoogleLogo } from "@/features/global/components/icons";
import { Item } from "@/features/global/components/item/item";
import { SettingsSection } from "@/features/global/components/settings-section";
import { formatDisplayDate } from "@/features/global/utils";

import type { UserIdentity } from "@supabase/supabase-js";

/**
 * ConnectedAccountsView Component
 *
 * Presentational client component that lists all OAuth and email identities
 * linked to the user's account. Provides an "Unlink" button for each non-email
 * provider, with a guard that disables unlinking when it would leave the user
 * with no remaining login method.
 *
 * Unlink guard: the Unlink button is disabled when the user only has one
 * identity (removing it would leave zero login methods).
 *
 * Kept separate from ConnectedAccountsContent so it can be tested without
 * mocking server-only utilities.
 */
export function ConnectedAccountsView({ identities }: ConnectedAccountsViewProps) {
  const t = useTranslations("auth.connectedAccounts");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingIdentityId, setPendingIdentityId] = useState<string | null>(null);

  // An identity is the last remaining login method when total count is 1.
  const isOnlyIdentity = identities.length === 1;

  const handleUnlink = (identity: UserIdentity) => {
    setPendingIdentityId(identity.id);

    startTransition(async () => {
      const result = await unlinkIdentityAction(identity);

      if (result.hasError) {
        toast.error(result.message);
      } else {
        router.refresh();
      }

      setPendingIdentityId(null);
    });
  };

  const getProviderIcon = (provider: string) => {
    if (provider === "google") {
      return <GoogleLogo />;
    }
    if (provider === "facebook") {
      return <FacebookLogo />;
    }
    // email and any other providers
    return <Mail />;
  };

  const getProviderDisplayName = (provider: string): string => {
    if (provider === "google") return t("providers.google");
    if (provider === "facebook") return t("providers.facebook");
    return t("providers.email");
  };

  return (
    <SettingsSection tag={t("tag")} title={t("title")} description={t("description")}>
      {identities.map((identity) => {
        const isEmail = identity.provider === "email";
        const isThisButtonPending = isPending && pendingIdentityId === identity.id;
        const isUnlinkDisabled = isOnlyIdentity || isPending;
        const identityEmail = typeof identity.identity_data?.email === "string" ? identity.identity_data.email : "";

        return (
          <Item
            key={identity.id}
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            icon={getProviderIcon(identity.provider)}
            iconVariant="outline" iconSize="xs" iconRounded="control"
            label={getProviderDisplayName(identity.provider)}
            description={t("connectedSince", { email: identityEmail, date: formatDisplayDate(identity.created_at) })}
            suffix={
              !isEmail ? (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={isUnlinkDisabled}
                  onClick={() => handleUnlink(identity)}
                  tooltip={isOnlyIdentity ? t("messages.cannotUnlinkLast") : undefined}
                >
                  {isThisButtonPending ? t("messages.unlinkLoading") : t("actions.unlink")}
                </Button>
              ) : undefined
            }
          />
        );
      })}
    </SettingsSection>
  );
}
