import { ExpandToggleButton } from "@/features/global/components/button/expand-toggle-button"
import { IndustrialCard } from "@/features/global/components/industrial-card"
import { Text } from "@/features/global/components/typography/text/text"
import { Title } from "@/features/global/components/typography/title/title"
import type { SettingsSectionProps } from "@/features/global/types/settings-section.types"

/**
 * Common frame of every settings screen card: IndustrialCard strip with the tag, then title,
 * description and the rows. The save button always goes in `footer`, so it sits in the same place
 * on every screen. With `collapsible` the strip carries the expand toggle and the body hides.
 */
export function SettingsSection({ tag, title, description, status, footer, action, collapsible, destructive, children }: SettingsSectionProps) {
  const isOpen = !collapsible || collapsible.expanded

  return (
    <IndustrialCard
      className={destructive ? "border-destructive/40 [&>div:first-of-type]:text-destructive" : undefined}
      tag={tag}
      rev={status}
      action={
        action || collapsible ? (
          <>
            {action}
            {collapsible && (
              <ExpandToggleButton isExpanded={collapsible.expanded} onToggle={collapsible.onToggle} className="text-muted-foreground" />
            )}
          </>
        ) : undefined
      }
      footer={isOpen ? footer : undefined}
    >
      <div className="flex flex-col gap-1 px-4 py-4">
        <Title size="sm">{title}</Title>
        {description && (
          <Text size="sm" tone="muted">
            {description}
          </Text>
        )}
      </div>
      {isOpen && children && <div className="flex flex-col gap-3 border-t border-border p-4">{children}</div>}
    </IndustrialCard>
  )
}
