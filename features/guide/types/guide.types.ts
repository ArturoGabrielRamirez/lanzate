import type { LucideIcon } from 'lucide-react';

export interface AskNaviButtonProps {
  question: string;
}

export interface GuideItemProps {
  item: GuideItem;
  open: boolean;
  onToggle: () => void;
}

export interface GuideSectionProps {
  section: GuideSection;
  open: boolean;
  onToggle: () => void;
}

export interface GuideLink {
  label: string;
  href: (subdomain: string) => string;
}

export interface GuideItem {
  id: string;
  question: string;
  answer: string;
  naviQuestion?: string;
  links?: GuideLink[];
}

export interface GuideSection {
  id: string;
  tag: string;
  title: string;
  description: string;
  icon: LucideIcon;
  hasNaviCoverage: boolean;
  comingSoonNote?: string;
  items: GuideItem[];
}
