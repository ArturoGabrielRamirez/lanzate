"use client"

import { RouteError } from "@/features/global/components/route-error/route-error"
import type { RouteErrorProps } from "@/features/global/types/route-error.types"

export default function PrivateError(props: RouteErrorProps) {
  return <RouteError {...props} />
}
