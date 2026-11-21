"use client";

import { FLOATING_NAV_ACTIVE_CLASS, floatingNavDomId } from "@/features/global/components/floating-nav/floating-nav.constants";
import { FloatingToolbarMenu } from "@/features/global/components/floating-toolbar/floating-toolbar-menu";
import { FloatingToolbarMenuContent } from "@/features/global/components/floating-toolbar/floating-toolbar-menu-content";
import { FloatingToolbarMenuItem } from "@/features/global/components/floating-toolbar/floating-toolbar-menu-item";
import { FloatingToolbarMenuTrigger } from "@/features/global/components/floating-toolbar/floating-toolbar-menu-trigger";
import { FloatingToolbarSubmenu } from "@/features/global/components/floating-toolbar/floating-toolbar-submenu";
import { FloatingToolbarSubmenuContent } from "@/features/global/components/floating-toolbar/floating-toolbar-submenu-content";
import { FloatingToolbarSubmenuTrigger } from "@/features/global/components/floating-toolbar/floating-toolbar-submenu-trigger";
import type { FloatingNavLink, FloatingNavMenuEntry, FloatingNavOption } from "@/features/global/types/floating-nav.types";
import { cn } from "@/features/shadcn/utils/cn";

interface FloatingNavMenuProps {
  option: Extract<FloatingNavOption, { kind: "menu" }>;
  backLabel: string;
  onNavigate: (href: string) => void;
}

/**
 * A toolbar option that opens a panel of links. Each item's value is its href:
 * the menu's `onAction` runs for the first panel and the nested ones alike.
 */
export function FloatingNavMenu({ option, backLabel, onNavigate }: FloatingNavMenuProps) {
  return (
    <FloatingToolbarMenu onAction={(value: string) => onNavigate(value)}>
      <FloatingToolbarMenuTrigger
        id={floatingNavDomId(option.id)}
        label={option.label}
        className={cn(option.active && FLOATING_NAV_ACTIVE_CLASS)}
      >
        {option.icon}
      </FloatingToolbarMenuTrigger>
      <FloatingToolbarMenuContent>
        {option.entries.map((entry, index) => (
          <FloatingNavMenuEntryItem key={`${entry.label}-${index}`} entry={entry} backLabel={backLabel} />
        ))}
      </FloatingToolbarMenuContent>
    </FloatingToolbarMenu>
  );
}

function FloatingNavMenuEntryItem({ entry, backLabel }: { entry: FloatingNavMenuEntry; backLabel: string }) {
  if (entry.kind === "link") return <FloatingNavLinkItem link={entry} />;

  return (
    <FloatingToolbarSubmenu>
      <FloatingToolbarSubmenuTrigger icon={entry.icon} className={cn(entry.active && FLOATING_NAV_ACTIVE_CLASS)}>
        {entry.label}
      </FloatingToolbarSubmenuTrigger>
      <FloatingToolbarSubmenuContent title={entry.label} backLabel={backLabel}>
        {entry.items.map((link, index) => (
          <FloatingNavLinkItem key={`${link.label}-${index}`} link={link} />
        ))}
      </FloatingToolbarSubmenuContent>
    </FloatingToolbarSubmenu>
  );
}

function FloatingNavLinkItem({ link }: { link: FloatingNavLink }) {
  const disabled = link.disabled || !link.href;
  return (
    <FloatingToolbarMenuItem
      value={link.href ?? link.label}
      icon={link.icon}
      disabled={disabled}
      aria-current={link.active ? "page" : undefined}
      className={cn(link.active && FLOATING_NAV_ACTIVE_CLASS)}
    >
      {link.label}
    </FloatingToolbarMenuItem>
  );
}
