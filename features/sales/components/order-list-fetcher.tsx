import { getStoreOrdersAction } from '@/features/sales/actions/get-store-orders.action';
import { OrderListContainer } from '@/features/sales/components/order-list-container';
import type { GetOrdersFilters } from '@/features/sales/types/order-listing.types';

interface OrderListFetcherProps {
  storeId: string;
  subdomain: string;
  searchParams: Record<string, string | string[] | undefined>;
}

function parseOrderQueryParams(searchParams: Record<string, string | string[] | undefined>): Omit<GetOrdersFilters, 'storeId'> {
  const get = (key: string) => {
    const val = searchParams[key];
    return typeof val === 'string' ? val : undefined;
  };

  const page = parseInt(get('page') ?? '1', 10);
  const pageSize = parseInt(get('pageSize') ?? '20', 10);
  const sortRaw = get('sort') ?? 'createdAt-desc';
  const [sortBy, sortOrder] = sortRaw.split('-') as [string, 'asc' | 'desc'];

  return {
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 20,
    search: get('search') || undefined,
    lifecycleStatus: get('lifecycleStatus') || undefined,
    channel: get('channel') || undefined,
    sortBy,
    sortOrder: sortOrder === 'asc' ? 'asc' : 'desc',
  };
}

export async function OrderListFetcher({ storeId, subdomain, searchParams }: OrderListFetcherProps) {
  const filters = parseOrderQueryParams(searchParams);

  const result = await getStoreOrdersAction({ storeId, ...filters });

  if (result.hasError || !result.payload) {
    return (
      <div className="container mx-auto py-8">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <p className="text-destructive">Error al cargar las órdenes. Por favor, inténtalo de nuevo.</p>
        </div>
      </div>
    );
  }

  return (
    <OrderListContainer
      orders={result.payload.data}
      total={result.payload.total}
      storeId={storeId}
      subdomain={subdomain}
    />
  );
}
