export type PosAccordionSection = "checkout" | "permissions" | "display" | "cash";

export interface PosAccordionContextValue {
  expanded: PosAccordionSection | null;
  toggle: (section: PosAccordionSection) => void;
}
