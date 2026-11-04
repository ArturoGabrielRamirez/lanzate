"use client"

import { useParams } from "next/navigation"

import { NotFoundState } from "@/features/global/components/not-found-state/not-found-state"

/**
 * 404 inside a store (an order, product or page that does not exist): it renders under the
 * store header and tabs, and sends the person back to that store, not out of it.
 */
export function StoreNotFound() {
  const { subdomain } = useParams<{ subdomain: string }>()

  return <NotFoundState homeHref={`/stores/${subdomain}`} homeLabelKey="backToStore" />
}
