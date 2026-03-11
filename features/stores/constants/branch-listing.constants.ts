export const BRANCH_DEFAULT_SORT = 'createdAt-desc';

export const BRANCH_SORT_OPTIONS = [
    { value: "createdAt-desc", label: "Más recientes" },
    { value: "createdAt-asc", label: "Más antiguas" },
    { value: "name-asc", label: "Nombre A-Z" },
    { value: "name-desc", label: "Nombre Z-A" },
] as const;

export function getBranchSortOptions(t: (key: string) => string) {
    return [
        { value: "createdAt-desc", label: t('newestLabel') },
        { value: "createdAt-asc",  label: t('oldestLabel') },
        { value: "name-asc",       label: t('nameAscLabel') },
        { value: "name-desc",      label: t('nameDescLabel') },
    ];
}
