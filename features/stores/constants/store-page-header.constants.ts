export interface StoreSegmentConfig {
  title: string;
  label: string;
}

export function getStoreSegmentConfig(
  t: (key: string) => string
): Record<string, StoreSegmentConfig> {
  return {
    "": { title: t("dashboard"), label: "" },
    products: { title: t("products"), label: t("products") },
    orders: { title: t("orders"), label: t("orders") },
    operations: { title: t("operations"), label: t("operations") },
    history: { title: t("history"), label: t("history") },
  };
}
