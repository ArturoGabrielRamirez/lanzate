"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { useState } from "react";

import { NaviMascot } from "@/features/ai-assistant/components/lanzatito-mascot/navi-mascot";
import { useNaviPanel } from "@/features/ai-assistant/hooks/use-navi-panel";
import { preloadNaviPanel } from "@/features/ai-assistant/utils/preload-navi-panel.utils";
import { BottomNavItem } from "@/features/global/components/bottom-nav/bottom-nav-item";
import { BottomNavPanel } from "@/features/global/components/bottom-nav/bottom-nav-panel";
import { BOTTOM_NAV_BAR_SPRING } from "@/features/global/constants/ui.constants";
import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { useScrollDirection } from "@/features/global/hooks/use-scroll-direction";
import { ONBOARDING_IDS } from "@/features/onboarding/constants/onboarding-ids";

export function BottomNavBar() {
  const isMobile = useIsMobile();
  const { config, isHidden, activePanel, setActivePanel } = useBottomNav();
  const { isOpen: isNaviOpen, toggle: toggleNavi } = useNaviPanel();
  const t = useTranslations("aiAssistant");
  const scrollDirection = useScrollDirection();
  const [isVisible, setIsVisible] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-hide on scroll down, show on scroll up
  useEffect(() => {
    if (scrollDirection === "down") {
      setIsVisible(false);
      setActivePanel(null);
    } else if (scrollDirection === "up") {
      setIsVisible(true);
    }
  }, [scrollDirection, setActivePanel]);

  // Show on tap/touch anywhere on the screen
  useEffect(() => {
    const handleTouch = () => setIsVisible(true);
    document.addEventListener("touchstart", handleTouch, { passive: true });
    return () => document.removeEventListener("touchstart", handleTouch);
  }, []);

  // Close panel on click outside
  useEffect(() => {
    if (!activePanel) return;

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setActivePanel(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside, {
      passive: true,
    });
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [activePanel, setActivePanel]);

  if (!isMobile || !config || isHidden) return null;

  const activePanelItem = config.primaryItems.find(
    (item) => item.id === activePanel,
  );
  const panelContent = activePanelItem?.panel?.content ?? null;

  const handlePanelToggle = (id: string) => {
    setActivePanel(activePanel === id ? null : id);
  };

  return (
    <motion.footer
      ref={containerRef}
      className="fixed bottom-0 left-0 right-0 z-50 flex flex-col items-center pb-[env(safe-area-inset-bottom,0px)] px-4"
      animate={{ y: isVisible ? "0%" : "110%" }}
      transition={BOTTOM_NAV_BAR_SPRING}
    >
      {/* Panel above toolbar */}
      <BottomNavPanel activePanel={activePanel} content={panelContent} />

      {/* Toolbar pill */}
      <motion.div
        layout
        className="flex items-center bg-card/55 backdrop-blur-xl border border-border rounded-[4px] p-1 mb-3 w-full max-w-sm h-14 dark:shadow-[0px_30px_20px_40px_rgba(0,0,0,0.7)] shadow-[0px_30px_20px_40px_rgba(0,0,0,0.3)]"
      >
        {config.primaryItems.map((item) => (
          <BottomNavItem
            key={item.id}
            item={item}
            isActivePanel={activePanel === item.id}
            onPanelToggle={handlePanelToggle}
          />
        ))}

        {/* Navi — AI assistant */}
        {/* Exception: the Navi tab of the bottom bar, same as the other tabs (see bottom-nav-item.tsx) */}
        <button
          id={ONBOARDING_IDS.naviBottomNav}
          onClick={() => { setActivePanel(null); toggleNavi(); }}
          onTouchStart={preloadNaviPanel}
          onPointerEnter={preloadNaviPanel}
          aria-label={isNaviOpen ? t("closePanel") : t("title")}
          aria-expanded={isNaviOpen}
          className="flex-1 h-full flex items-center justify-center cursor-pointer"
        >
          <motion.div
            className="aspect-square h-full flex items-center justify-center rounded-2xl mx-auto transition-colors"
            animate={{
              backgroundColor: isNaviOpen ? "hsl(var(--accent))" : "transparent",
            }}
          >
            <NaviMascot state="ready" size={28} />
          </motion.div>
        </button>
      </motion.div>
    </motion.footer>
  );
}
