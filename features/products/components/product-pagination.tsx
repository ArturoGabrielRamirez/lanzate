"use client";

import { ListPagination } from "@/features/global/components/pagination/list-pagination";
import type { ProductPaginationProps } from "@/features/products/types/components";

export function ProductPagination(props: ProductPaginationProps) {
  return <ListPagination {...props} />;
}
