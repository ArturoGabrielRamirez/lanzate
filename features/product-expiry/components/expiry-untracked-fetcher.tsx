import { getProductsWithoutExpiryTrackingData } from '@/features/product-expiry/data/get-products-without-expiry-tracking.data';
import { ExpiryUntrackedRow } from '@/features/product-expiry/components/expiry-untracked-row';

interface ExpiryUntrackedFetcherProps {
  storeId: string;
  subdomain: string;
  search?: string;
}

export async function ExpiryUntrackedFetcher({
  storeId,
  subdomain,
  search,
}: ExpiryUntrackedFetcherProps) {
  const products = await getProductsWithoutExpiryTrackingData(storeId, search);

  if (products.length === 0) {
    return (
      <p className="px-4 py-6 text-sm text-muted-foreground text-center">
        {search
          ? 'No hay productos que coincidan con la búsqueda.'
          : 'Todos los productos tienen seguimiento de vencimientos activado.'}
      </p>
    );
  }

  return (
    <div>
      {products.map((product) => (
        <ExpiryUntrackedRow key={product.id} product={product} subdomain={subdomain} />
      ))}
    </div>
  );
}
