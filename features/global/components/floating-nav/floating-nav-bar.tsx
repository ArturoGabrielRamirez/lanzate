"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { NaviMascot } from "@/features/ai-assistant/components/lanzatito-mascot/navi-mascot";
import { useNaviPanel } from "@/features/ai-assistant/hooks/use-navi-panel";
import { preloadNaviPanel } from "@/features/ai-assistant/utils/preload-navi-panel.utils";
import { FloatingNavMenu } from "@/features/global/components/floating-nav/floating-nav-menu";
import { FLOATING_NAV_ACTIVE_CLASS, FLOATING_NAV_HIGHLIGHT_CLASS, FLOATING_NAV_COLLAPSE_MIN_DISTANCE, FLOATING_NAV_SPACE, FLOATING_NAV_SPACE_HIDDEN, FLOATING_NAV_SPACE_SETTLE_MS, FLOATING_NAV_SPACE_VAR, floatingNavDomId } from "@/features/global/components/floating-nav/floating-nav.constants";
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
 * The app's mobile navigation (below 1024px; full width under 768px, a contracted pill
 * from 768px): the Lanzate UI floating toolbar,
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
  // While the page padding animates, the document height changes and the browser may clamp
  // scrollY, which looks like a scroll up. Scroll frames in that window are ignored so the
  // bar doesn't flip back and bounce at the bottom of the page.
  const spaceSettlesAt = useRef(0);
  const isSpaceSettling = useCallback(() => performance.now() < spaceSettlesAt.current, []);
  const scrollDirection = useScrollDirection(isSpaceSettling);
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

  const isShown = isMobile && !!toolbarConfig && !isHidden && isVisible;

  // Tell page content how much room to keep for the bar (read by SectionPageFrame). It drops
  // to the normal side padding once the bar slides away or isn't rendered, and the frame
  // animates the change.
  //
  // Growing the space is always invisible (the page only gets longer below the viewport).
  // Shrinking it near the bottom of the page isn't: the browser clamps scrollY and the content
  // slides down. So the shrink waits until the person is far enough from the bottom, and runs
  // on scroll, so it happens unseen.
  useEffect(() => {
    const root = document.documentElement;
    let isCollapsed = false;

    const setSpace = (collapsed: boolean) => {
      isCollapsed = collapsed;
      spaceSettlesAt.current = performance.now() + FLOATING_NAV_SPACE_SETTLE_MS;
      root.style.setProperty(FLOATING_NAV_SPACE_VAR, collapsed ? FLOATING_NAV_SPACE_HIDDEN : FLOATING_NAV_SPACE);
    };

    const update = () => {
      if (isShown) {
        if (isCollapsed) setSpace(false);
        return;
      }
      if (isCollapsed) return;
      const distanceToBottom = root.scrollHeight - window.innerHeight - window.scrollY;
      if (distanceToBottom >= FLOATING_NAV_COLLAPSE_MIN_DISTANCE) setSpace(true);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      root.style.removeProperty(FLOATING_NAV_SPACE_VAR);
    };
  }, [isShown]);

  if (!isMobile || !toolbarConfig || isHidden) return null;

  const navigate = (href: string) => router.push(href);

  return (
    <FloatingToolbar
      aria-label={t("label")}
      // Phones (below md): full-width bar docked to the bottom edge. Tablets (md to lg): the
      // contracted floating pill. Desktop (lg+): not rendered (isMobile is false there).
      className="max-md:w-full max-md:rounded-none max-md:border-x-0 max-md:border-b-0 max-md:pb-[env(safe-area-inset-bottom)] max-md:*:w-full max-md:*:justify-around"
      wrapperClassName={cn(
        "z-50 transition-transform duration-300 ease-out motion-reduce:transition-none max-md:inset-x-0 max-md:bottom-0",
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
