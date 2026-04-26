export type PaymentsAccordionSection = "payment" | "shipping" | "minimums";

export interface PaymentsAccordionContextValue {
  expanded: PaymentsAccordionSection | null;
  toggle: (section: PaymentsAccordionSection) => void;
}
