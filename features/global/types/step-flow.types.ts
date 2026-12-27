/** What a step flow (Stepper, StepNavigation) offers to the buttons inside it. */
export interface StepFlowContextValue {
  goBack?: () => void;
  goNext?: () => void;
}
