import { Text } from "@/features/global/components/typography/text/text";
import type { DetailMetaItem, DetailMetaListProps } from "@/features/global/types/detail-summary-card.types";

/** Icon + value pairs in a wrapping row. Items that do not exist are left out; with none left, nothing is drawn. */
export function DetailMetaList({ items }: DetailMetaListProps) {
  const visible = items.filter((item): item is DetailMetaItem => Boolean(item) && !(item as DetailMetaItem).hidden);
  if (visible.length === 0) return null;

  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
      {visible.map((item, index) => (
        <li key={index} className="flex items-center gap-1.5">
          <Text as="span" size="inherit" tone="primary" className="flex items-center [&_svg]:size-3.5">
            {item.icon}
          </Text>
          {item.label ? (
            <Text as="span" size="xs">
              {item.label}
            </Text>
          ) : null}
          <Text as="span" size="sm" tone={item.muted ? "muted" : "foreground"}>
            {item.value}
          </Text>
        </li>
      ))}
    </ul>
  );
}
