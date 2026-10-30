import { NotFoundState } from "@/features/global/components/not-found-state/not-found-state"

/** Receipts open in their own tab, so the way out is the dashboard and not the public landing. */
export default function PrintNotFound() {
  return <NotFoundState homeHref="/dashboard" homeLabelKey="backToDashboard" />
}
