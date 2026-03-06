"use client";

import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { useState } from "react";

import { BottomNavItem } from "@/features/global/components/bottom-nav/bottom-nav-item";
import { BottomNavPanel } from "@/features/global/components/bottom-nav/bottom-nav-panel";
import { SEARCH_INPUT_FOCUS_DELAY_MS } from "@/features/global/constants/timings.constants";
import { BOTTOM_NAV_BAR_SPRING } from "@/features/global/constants/ui.constants";
import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { useScrollDirection } from "@/features/global/hooks/use-scroll-direction";

const SEARCH_PANEL_ID = "search";

function SearchPanelContent() {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), SEARCH_INPUT_FOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="px-3 py-2 min-w-65">
      <input
        ref={inputRef}
        type="text"
        placeholder="Buscar..."
        className="w-full border-0 outline-none bg-transparent text-sm focus-visible:ring-0 focus-visible:ring-offset-0 text-foreground placeholder:text-muted-foreground"
      />
    </div>
  );
}

export function BottomNavBar() {
  const isMobile = useIsMobile();
  const { config, activePanel, setActivePanel } = useBottomNav();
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

  if (!isMobile || !config) return null;

  const activePanelItem = config.primaryItems.find(
    (item) => item.id === activePanel
  );
  const panelContent =
    activePanel === SEARCH_PANEL_ID
      ? <SearchPanelContent />
      : (activePanelItem?.panel?.content ?? null);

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
      <div className="flex items-center gap-1 bg-card/55 backdrop-blur-xl border border-border rounded-[18px] p-1 mb-3 w-full max-w-sm">
        <motion.div layout className="flex items-center gap-0.5 flex-1 justify-center">
          {config.primaryItems.map((item) => (
            <BottomNavItem
              key={item.id}
              item={item}
              isActivePanel={activePanel === item.id}
              onPanelToggle={handlePanelToggle}
            />
          ))}
        </motion.div>

        {/* Divider */}
        {config.primaryItems.length > 0 && (
          <div className="w-px h-6 bg-border shrink-0" />
        )}

        {/* Search */}
        <button
          onClick={() => handlePanelToggle(SEARCH_PANEL_ID)}
          className="shrink-0 flex items-center justify-center w-10 h-10 cursor-pointer"
        >
          <HugeiconsIcon
            icon={Search01Icon}
            className="w-5 h-5 text-muted-foreground"
          />
        </button>
      </div>
    </motion.footer>
  );
}
