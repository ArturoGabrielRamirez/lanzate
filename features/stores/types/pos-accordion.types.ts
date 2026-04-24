export type PosAccordionSection = "checkout" | "permissions" | "display";

export interface PosAccordionContextValue {
  expanded: PosAccordionSection | null;
  toggle: (section: PosAccordionSection) => void;
}
