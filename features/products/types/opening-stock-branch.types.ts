/** An open branch of a store, as the stock lock reads it. */
export interface OpeningStockBranchOption {
  id: string;
  isMain: boolean;
  createdAt?: Date;
}
