export interface ProductNameMatches {
  count: number;
  /** One of the products that already has the name, to point to it. */
  match: { id: string; name: string } | null;
}
