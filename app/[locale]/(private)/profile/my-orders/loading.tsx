import { MyOrdersSkeleton } from '@/features/auth/components/my-orders-skeleton'

/** Loading state of the buyer orders page: the same frame as the loaded one. */
export default function MyOrdersLoading() {
  return <MyOrdersSkeleton />
}
