"use client";

import { ArrowLeft, BookOpen, CircleHelp, Clock, Globe, Palette, Star, SunMoon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Item } from "@/features/global/components/item/item";
import type { NavBtn } from "@/features/global/types/sidebar-nav.types";
import { PROFILE_LEADING_SLASH_REGEX } from "@/features/profile/constants";
import { getProfileSubNavButtons } from "@/features/profile/constants/profile-side-nav.constants";
import { cn } from "@/features/shadcn/utils/cn";
import { Link, usePathname, useRouter } from "@/i18n/navigation";

const HELP_SEGMENTS = ["support", "docs", "feedback"];

export function ProfileSideNav() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("profile.sidebar");

  const profileBase = pathname.split("/profile")[0] + "/profile";
  const afterBase = pathname.split("/profile")[1] ?? "";
  const segments = afterBase.replace(PROFILE_LEADING_SLASH_REGEX, "").split("/");
  const segment = segments[0] ?? "";
  const subsegment = segments[1] ?? "";

  const subNavLabels = {
    myPlan: t("myPlan"),
    paymentHistory: t("paymentHistory"),
    password: t("password"),
    email: t("email"),
    sessions: t("sessions"),
    general: t("general"),
  };

  const sectionItems = getProfileSubNavButtons(profileBase, segment, subsegment, subNavLabels);

  const backItem: NavBtn = {
    icon: <ArrowLeft className="size-4.5" />,
    label: t("back"),
    onClick: () => router.back(),
  };

  const footerItems: NavBtn[] = [
    {
      icon: <CircleHelp className="size-4.5" />,
      label: t("help"),
      href: `${profileBase}/support`,
      active: HELP_SEGMENTS.includes(segment),
      shortcut: ["R"],
    },
    { icon: <Palette className="size-4.5" />, label: t("appearance"), disabled: true },
    { icon: <Globe className="size-4.5" />, label: t("language"), disabled: true },
    { icon: <Clock className="size-4.5" />, label: t("timezone"), disabled: true },
    { icon: <SunMoon className="size-4.5" />, label: t("theme"), disabled: true },
    { icon: <BookOpen className="size-4.5" />, label: t("docs"), disabled: true },
    { icon: <Star className="size-4.5" />, label: t("feedback"), disabled: true },
  ];

  return (
    <aside className="hidden lg:flex flex-col h-full border-r border-l bg-muted z-20 shadow dark:shadow-2xl">
      <div className="flex flex-col">
        <SideNavRow item={backItem} />
      </div>
      <div className="">
        {sectionItems.length > 0 && (
          <nav className="flex flex-col">
            {sectionItems.map((item, i) => (
              <SideNavRow key={i} item={item} />
            ))}
          </nav>
        )}
      </div>
      <div
        className={cn(
          "flex flex-col gap-1",
          sectionItems.length > 0 && "border-t border-border pt-3",
        )}
      >
        {footerItems.map((item, i) => (
          <SideNavRow key={i} item={item} />
        ))}
      </div>
    </aside>
  );
}

function SideNavRow({ item }: { item: NavBtn }) {
  const content = (
    <Item
      layout="horizontal"
      icon={item.icon}
      label={item.label}
      suffix={
        item.badge && item.badge > 0 ? (
          <span className="min-w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[9px] font-bold leading-none flex items-center justify-center px-1">
            {item.badge > 99 ? "99+" : item.badge}
          </span>
        ) : undefined
      }
      onClick={item.onClick}
      interactive={!item.disabled}
      rounded="none"
      padding="sm"
      size="sm"
      iconVariant={item.active ? "primary" : "ghost"}
      variant={item.active ? "primary" : "ghost"}
      hover="primary"
      shortcutKey={item.shortcut?.[0]}
      className={cn(
        item.active ? "w-full bg-primary/20 text-primary" : "w-full bg-transparent text-muted-foreground",
        item.disabled && "opacity-50 pointer-events-none",
      )}
    />
  );

  if (item.href && !item.disabled) {
    return <Link href={item.href}>{content}</Link>;
  }

  return content;
}
