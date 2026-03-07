"use client";

import {
  ArrowLeft,
  MoreHorizontal,
  Share2,
  Package,
  Store as StoreIcon,
  Settings,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/features/global/components/button/button";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { CreateProductForm } from "@/features/products/components/create-form";
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerTrigger,
  DropDrawerGroup,
  DropDrawerSeparator,
} from "@/features/shadcn/components/ui/dropdrawer";
import { ShareStoreDialog } from "@/features/stores/components/share-store-dialog";
import { useRouter } from "@/i18n/navigation";


import type { Store } from "@prisma/client";

interface StoreHeaderToolbarProps {
  store: Store;
  isOwner?: boolean;
}

/**
 * StoreHeaderToolbar - Toolbar with actions for the store header
 *
 * Provides navigation (go back), sharing, and more options.
 * Responsive: Desktop shows separate buttons, Mobile shows DropDrawer only.
 */
export function StoreHeaderToolbar({
  store,
  isOwner = true,
}: StoreHeaderToolbarProps) {
  const t = useTranslations("store.toolbar");
  const router = useRouter();
  const isMobile = useIsMobile();
  const [isShareOpen, setIsShareOpen] = useState(false);

  const handleGoBack = () => {
    router.back();
  };

  const handleShare = () => {
    setIsShareOpen(true);
  };

  return (
    <div className="flex items-center gap-2 justify-end container mx-auto mt-auto opacity-50 group-hover:opacity-100 transition-opacity">
      {/* Desktop: all actions as inline icon buttons */}
      {!isMobile && (
        <>
          <Button
            variant="outline"
            size="icon"
            onClick={handleGoBack}
            aria-label={t("back")}
            tooltip={t("back")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={handleShare}
            aria-label={t("share")}
            tooltip={t("share")}
          >
            <Share2 className="h-4 w-4" />
          </Button>
          {isOwner && (
            <CreateProductForm
              storeId={store.id}
              trigger={
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t("createProduct")}
                  tooltip={t("createProduct")}
                >
                  <Package className="h-4 w-4" />
                </Button>
              }
            />
          )}
          <Button variant="outline" size="icon" aria-label={t("editStore")} tooltip={t("editStore")} disabled>
            <StoreIcon className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label={t("settings")} tooltip={t("settings")} disabled>
            <Settings className="h-4 w-4" />
          </Button>
        </>
      )}

      {/* Mobile: only the three-dots trigger, all actions inside the drawer */}
      {isMobile && (
        <DropDrawer>
          <DropDrawerTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label={t("moreOptions")}
              noTooltip
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropDrawerTrigger>
          <DropDrawerContent>
            <DropDrawerGroup>
              <DropDrawerItem onClick={handleGoBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t("back")}
              </DropDrawerItem>
              <DropDrawerItem onClick={handleShare}>
                <Share2 className="h-4 w-4 mr-2" />
                {t("share")}
              </DropDrawerItem>
            </DropDrawerGroup>
            <DropDrawerSeparator />
            <DropDrawerGroup>
              {isOwner && (
                <CreateProductForm
                  storeId={store.id}
                  trigger={
                    <DropDrawerItem>
                      <Package className="h-4 w-4 mr-2" />
                      {t("createProduct")}
                    </DropDrawerItem>
                  }
                />
              )}
              <DropDrawerItem disabled>
                <StoreIcon className="h-4 w-4 mr-2" />
                {t("editStore")}
              </DropDrawerItem>
              <DropDrawerItem disabled>
                <Settings className="h-4 w-4 mr-2" />
                {t("settings")}
              </DropDrawerItem>
            </DropDrawerGroup>
          </DropDrawerContent>
        </DropDrawer>
      )}

      {/* Share Dialog */}
      <ShareStoreDialog
        open={isShareOpen}
        onOpenChange={setIsShareOpen}
        subdomain={store.subdomain}
        storeName={store.name}
      />
    </div>
  );
}
