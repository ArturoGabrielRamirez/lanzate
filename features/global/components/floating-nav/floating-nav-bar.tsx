"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { NaviMascot } from "@/features/ai-assistant/components/lanzatito-mascot/navi-mascot";
import { useNaviPanel } from "@/features/ai-assistant/hooks/use-navi-panel";
import { preloadNaviPanel } from "@/features/ai-assistant/utils/preload-navi-panel.utils";
import { FloatingNavMenu } from "@/features/global/components/floating-nav/floating-nav-menu";
import { FLOATING_NAV_ACTIVE_CLASS, FLOATING_NAV_HIGHLIGHT_CLASS, floatingNavDomId } from "@/features/global/components/floating-nav/floating-nav.constants";
import { FloatingToolbar } from "@/features/global/components/floating-toolbar/floating-toolbar";
import { FloatingToolbarButton } from "@/features/global/components/floating-toolbar/floating-toolbar-button";
import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { useScrollDirection } from "@/features/global/hooks/use-scroll-direction";
import { ONBOARDING_IDS } from "@/features/onboarding/constants/onboarding-ids";
import { cn } from "@/features/shadcn/utils/cn";
import { useRouter } from "@/i18n/navigation";

/**
 * FloatingNavBar
 *
 * The app's mobile navigation (below 1024px): the Lanzate UI floating toolbar,
 * filled from the toolbar config in BottomNavContext (the private shell sets
 * the default one, the store layout overrides it). Navi always goes last.
 *
 * Like the bar it replaced, it slides away while scrolling down, comes back on
 * scroll up or any touch, and disappears while `isHidden` is set (the POS).
 */
export function FloatingNavBar() {
  const isMobile = useIsMobile();
  const { toolbarConfig, isHidden } = useBottomNav();
  const { isOpen: isNaviOpen, toggle: toggleNavi } = useNaviPanel();
  const router = useRouter();
  const t = useTranslations("layout.floatingNav");
  const tNavi = useTranslations("aiAssistant");
  const scrollDirection = useScrollDirection();
  const [isVisible, setIsVisible] = useState(true);

  // Auto-hide on scroll down, show on scroll up
  useEffect(() => {
    if (scrollDirection === "down") setIsVisible(false);
    else if (scrollDirection === "up") setIsVisible(true);
  }, [scrollDirection]);

  // Show on tap/touch anywhere on the screen
  useEffect(() => {
    const handleTouch = () => setIsVisible(true);
    document.addEventListener("touchstart", handleTouch, { passive: true });
    return () => document.removeEventListener("touchstart", handleTouch);
  }, []);

  if (!isMobile || !toolbarConfig || isHidden) return null;

  const navigate = (href: string) => router.push(href);

  return (
    <FloatingToolbar
      aria-label={t("label")}
      wrapperClassName={cn(
        "z-50 transition-transform duration-300 ease-out motion-reduce:transition-none",
        !isVisible && "translate-y-[calc(100%+2rem)]",
      )}
    >
      {toolbarConfig.options.map((option) =>
        option.kind === "menu" ? (
          <FloatingNavMenu key={option.id} option={option} backLabel={t("back")} onNavigate={navigate} />
        ) : (
          <FloatingToolbarButton
            key={option.id}
            id={floatingNavDomId(option.id)}
            label={option.label}
            aria-current={option.active ? "page" : undefined}
            onClick={() => navigate(option.href)}
            className={cn(option.highlight ? FLOATING_NAV_HIGHLIGHT_CLASS : option.active && FLOATING_NAV_ACTIVE_CLASS)}
          >
            {option.icon}
          </FloatingToolbarButton>
        ),
      )}

      {/* Navi — AI assistant */}
      <FloatingToolbarButton
        id={ONBOARDING_IDS.naviBottomNav}
        label={isNaviOpen ? tNavi("closePanel") : tNavi("title")}
        aria-expanded={isNaviOpen}
        onClick={toggleNavi}
        onTouchStart={preloadNaviPanel}
        onPointerEnter={preloadNaviPanel}
        className={cn(isNaviOpen && FLOATING_NAV_ACTIVE_CLASS)}
      >
        <NaviMascot state="ready" size={28} />
      </FloatingToolbarButton>
    </FloatingToolbar>
  );
}
