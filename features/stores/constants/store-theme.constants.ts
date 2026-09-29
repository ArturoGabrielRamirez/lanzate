import type { SelectFieldOption } from '@/features/global/types/form';
import type { ThemeFormValues } from '@/features/stores/schemas/store-theme.schema';

export const THEME_BORDER_RADIUS_OPTIONS: SelectFieldOption[] = [
    { value: 'none', label: 'Sin redondeo' },
    { value: 'sm', label: 'Pequeño' },
    { value: 'md', label: 'Mediano' },
    { value: 'lg', label: 'Grande' },
    { value: 'full', label: 'Completo' },
];

export const THEME_FONT_FAMILY_OPTIONS: SelectFieldOption[] = [
    { value: 'sans', label: 'Sans-serif' },
    { value: 'serif', label: 'Serif' },
    { value: 'mono', label: 'Monospace' },
];

export const THEME_HEADER_LAYOUT_OPTIONS: SelectFieldOption[] = [
    { value: 'left', label: 'Izquierda' },
    { value: 'centered', label: 'Centrado' },
    { value: 'right', label: 'Derecha' },
];

export const THEME_FORM_DEFAULT_VALUES: ThemeFormValues = {
    name: 'Nuevo tema',
    primaryColor: '#FF6B4A',
    backgroundColor: '#ffffff',
    textColor: '#111827',
    borderRadius: 'md',
    fontFamily: 'sans',
    headerLayout: 'left',
    showHeaderLogo: true,
    showFooter: true,
};
