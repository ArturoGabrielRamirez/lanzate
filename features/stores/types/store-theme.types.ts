import type { Prisma, StoreTheme } from '@prisma/client';

// ─── Data layer ──────────────────────────────────────────────────────────────

export interface CreateStoreThemeInput {
    name: string;
    primaryColor: string;
    backgroundColor: string;
    textColor: string;
    borderRadius: string;
    fontFamily: string;
    headerLayout: string;
    showHeaderLogo: boolean;
    showFooter: boolean;
    homeSections?: Prisma.InputJsonValue | null;
}

export interface UpdateStoreThemeInput {
    name?: string;
    primaryColor?: string;
    backgroundColor?: string;
    textColor?: string;
    borderRadius?: string;
    fontFamily?: string;
    headerLayout?: string;
    showHeaderLogo?: boolean;
    showFooter?: boolean;
    homeSections?: Prisma.InputJsonValue | Prisma.NullTypes.JsonNull | null;
}

// ─── Component props ─────────────────────────────────────────────────────────

export interface StoreThemeColorFieldProps {
    name: string;
    label: string;
}

export interface StoreThemeEditorDialogProps {
    subdomain: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    theme?: StoreTheme | null;
    onSuccess: (theme: StoreTheme) => void;
}

export interface StoreThemesManagerProps {
    subdomain: string;
    initialThemes: StoreTheme[];
}

export interface ThemeCardProps {
    theme: StoreTheme;
    isActivating: boolean;
    isDeleting: boolean;
    onEdit: (t: StoreTheme) => void;
    onActivate: (t: StoreTheme) => void;
    onDuplicate: (t: StoreTheme) => void;
    onDelete: (t: StoreTheme) => void;
}

export interface EmptyThemesStateProps {
    onCreate: () => void;
}
