export interface GuideItem {
  id: string;
  question: string;
  answer: string;
  naviQuestion?: string;
}

export interface GuideSection {
  id: string;
  tag: string;
  title: string;
  hasNaviCoverage: boolean;
  comingSoonNote?: string;
  items: GuideItem[];
}
