"use client";

import { Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { unlinkIdentityAction } from "@/features/auth/actions/unlink-identity.action";
import type { ConnectedAccountsViewProps } from "@/features/auth/types/components";
import { Button } from "@/features/global/components/button/button";
import { FacebookLogo } from "@/features/global/components/icons";
import { GoogleLogo } from "@/features/global/components/icons";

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
      return <GoogleLogo className="h-5 w-5 shrink-0" />;
    }
    if (provider === "facebook") {
      return <FacebookLogo className="h-5 w-5 shrink-0" />;
    }
    // email and any other providers
    return <Mail className="h-5 w-5 shrink-0 text-muted-foreground" />;
  };

  const getProviderDisplayName = (provider: string): string => {
    if (provider === "google") return t("providers.google");
    if (provider === "facebook") return t("providers.facebook");
    return t("providers.email");
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>

      <ul className="space-y-3">
        {identities.map((identity) => {
          const isEmail = identity.provider === "email";
          const isThisButtonPending = isPending && pendingIdentityId === identity.id;
          const isUnlinkDisabled = isOnlyIdentity || isPending;

          return (
            <li
              key={identity.id}
              className="flex items-center justify-between gap-4 rounded-lg border p-3"
            >
              <div className="flex items-center gap-3">
                {getProviderIcon(identity.provider)}
                <span className="text-sm font-medium">
                  {getProviderDisplayName(identity.provider)}
                </span>
              </div>

              {!isEmail && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isUnlinkDisabled}
                  onClick={() => handleUnlink(identity)}
                  title={isOnlyIdentity ? t("messages.cannotUnlinkLast") : undefined}
                >
                  {isThisButtonPending
                    ? t("messages.unlinkLoading")
                    : t("actions.unlink")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
