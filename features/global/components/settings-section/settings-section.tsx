import { Children } from "react"

import { IndustrialCard } from "@/features/global/components/industrial-card"
import { Text } from "@/features/global/components/typography/text/text"
import { Title } from "@/features/global/components/typography/title/title"
import type { SettingsSectionProps } from "@/features/global/types/settings-section.types"

// Row frame: hairline below, small vertical space, and no tint: the ghost Item paints a primary wash in
// light mode that would hide the line.
const ROW_CLASS = "border-b border-border py-2 last:border-b-0 [&_[class*='bg-primary/5']]:bg-transparent"

/**
 * Common frame of every settings screen card: IndustrialCard strip with the tag, then title,
 * description and the rows. The rows are always visible, one under another with a hairline between
 * them (like the rows of a detail card), and tight: they carry no padding of their own, the frame
 * gives each one a small vertical space. The save button always goes in `footer`, so it sits in the
 * same place on every screen.
 */
export function SettingsSection({ id, tag, title, description, status, footer, action, destructive, children }: SettingsSectionProps) {
  const rows = Children.toArray(children)

  return (
    <IndustrialCard
      id={id}
      className={destructive ? "scroll-mt-24 border-destructive/40 [&>div:first-of-type]:text-destructive" : "scroll-mt-24"}
      tag={tag}
      rev={status}
      action={action}
      footer={footer}
    >
      <div className="flex flex-col gap-1 px-4 py-4">
        <Title size="sm">{title}</Title>
        {description && (
          <Text size="sm" tone="muted" weight="normal">
            {description}
          </Text>
        )}
      </div>
      {rows.length > 0 && (
        <div className="flex flex-col border-t border-border px-4">
          {rows.map((row, index) => (
            // Each row draws its own line: the rows are Items with a (transparent) border of their
            // own, which would win over a `divide-y` of the parent.
            <div key={index} className={ROW_CLASS}>
              {row}
            </div>
          ))}
        </div>
      )}
    </IndustrialCard>
  )
}
