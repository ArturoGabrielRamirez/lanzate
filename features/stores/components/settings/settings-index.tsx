import { Button } from '@/features/global/components/button/button';
import type { SettingsIndexProps } from '@/features/stores/types/settings-navigation.types';

/** Short index at the top of a long settings screen: one button per card, jumping to its anchor. */
export function SettingsIndex({ items, label }: SettingsIndexProps) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Button key={item.id} asChild variant="outline" size="xs">
          <a href={`#${item.id}`}>{item.label}</a>
        </Button>
      ))}
    </nav>
  );
}
