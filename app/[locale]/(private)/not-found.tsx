import { NotFoundState } from "@/features/global/components/not-found-state/not-found-state"

export default function PrivateNotFound() {
  return <NotFoundState homeHref="/dashboard" homeLabelKey="backToDashboard" />
}
