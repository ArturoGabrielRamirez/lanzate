import { Edit, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { ComponentType } from 'react';

interface EditDeleteOptions {
  onEdit?: () => void;
  onDelete?: () => void;
  editDisabled?: boolean;
  deleteDisabled?: boolean;
}

/**
 * ContextualMenuItem
 *
 * Single menu item returned by useContextualMenu.
 */
export interface ContextualMenuItem {
  label: string;
  icon: ComponentType<{ className?: string }>;
  onSelect: () => void;
  variant?: 'default' | 'destructive';
  disabled?: boolean;
  asChild?: boolean; // For Link components
}

/**
 * MenuContext
 *
 * Context type for determining which menu items to show.
 * Extensible for future routes.
 */
export type MenuContext = 'product-detail' | 'variant-detail' | 'store-header' | string;

/**
 * useContextualMenu
 *
 * Generic hook for route-based contextual menus.
 * Returns an array of menu items based on the context and provided options.
 *
 * @param context - The menu context (route-based identifier)
 * @param options - Configuration object with callbacks and data
 * @returns Array of ContextualMenuItem
 *
 * @example
 * const menuItems = useContextualMenu('product-detail', {
 *   onEdit: () => console.log('Edit'),
 *   onDelete: () => setDeleteOpen(true),
 * });
 */
export function useContextualMenu(
  context: MenuContext,
  options: EditDeleteOptions = {},
): ContextualMenuItem[] {
  const t = useTranslations('global.contextualMenu');

  switch (context) {
    case 'product-detail':
      return [
        {
          label: t('edit'),
          icon: Edit,
          onSelect: options.onEdit ?? (() => {}),
          disabled: options.editDisabled ?? true, // Disabled by default (not implemented)
          variant: 'default',
        },
        {
          label: t('delete'),
          icon: Trash2,
          onSelect: options.onDelete ?? (() => {}),
          disabled: options.deleteDisabled ?? false,
          variant: 'destructive',
        },
      ];

    case 'variant-detail':
      return [
        {
          label: t('edit'),
          icon: Edit,
          onSelect: options.onEdit ?? (() => {}),
          disabled: options.editDisabled ?? true,
          variant: 'default',
        },
        {
          label: t('delete'),
          icon: Trash2,
          onSelect: options.onDelete ?? (() => {}),
          disabled: options.deleteDisabled ?? false,
          variant: 'destructive',
        },
      ];

    case 'store-header':
      // Placeholder for future store header refactor
      // Would include: Back, Share, Create Product, Edit Store, Settings
      return [];

    default:
      // Extensible: custom contexts can be handled here
      return [];
  }
}
