import type { StoreTheme } from '@/features/stores/types';

export function mapPrismaThemeToStoreTheme(row: {
    primaryColor: string;
    backgroundColor: string;
    textColor: string;
    borderRadius: string;
    fontFamily: string;
    headerLayout: string;
    showHeaderLogo: boolean;
    showFooter: boolean;
}): StoreTheme {
    return {
        primaryColor: row.primaryColor,
        backgroundColor: row.backgroundColor,
        textColor: row.textColor,
        borderRadius: row.borderRadius as StoreTheme['borderRadius'],
        fontFamily: row.fontFamily as StoreTheme['fontFamily'],
        headerLayout: row.headerLayout as StoreTheme['headerLayout'],
        showHeaderLogo: row.showHeaderLogo,
        showFooter: row.showFooter,
    };
}
