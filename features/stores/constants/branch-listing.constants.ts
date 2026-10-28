export const BRANCH_DEFAULT_SORT = "createdAt-desc";

export function getBranchSortOptions(t: (key: string) => string) {
  return [
    { value: "createdAt-desc", label: t("newestLabel") },
    { value: "createdAt-asc", label: t("oldestLabel") },
    { value: "name-asc", label: t("nameAscLabel") },
    { value: "name-desc", label: t("nameDescLabel") },
  ];
}

/** Grid template shared by the branches table header and rows. */
export const BRANCH_ROW_GRID_CLASSNAME = "md:grid-cols-[2fr_1.5fr_1fr_1.5fr_160px]";
