export const BRANCH_DEFAULT_SORT = "createdAt-desc";

export function getBranchSortOptions(t: (key: string) => string) {
  return [
    { value: "createdAt-desc", label: t("newestLabel") },
    { value: "createdAt-asc", label: t("oldestLabel") },
    { value: "name-asc", label: t("nameAscLabel") },
    { value: "name-desc", label: t("nameDescLabel") },
  ];
}
