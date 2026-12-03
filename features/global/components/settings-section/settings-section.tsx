import { IndustrialCard } from "@/features/global/components/industrial-card"
import { Text } from "@/features/global/components/typography/text/text"
import { Title } from "@/features/global/components/typography/title/title"
import type { SettingsSectionProps } from "@/features/global/types/settings-section.types"

/**
 * Common frame of every settings screen card: IndustrialCard strip with the tag, then title,
 * description and the rows. The save button always goes in `footer`, so it sits in the same place
 * on every screen.
 */
export function SettingsSection({ tag, title, description, status, footer, children }: SettingsSectionProps) {
  return (
    <IndustrialCard tag={tag} rev={status} footer={footer}>
      <div className="flex flex-col gap-1 px-4 pt-4">
        <Title size="sm">{title}</Title>
        {description && (
          <Text size="sm" tone="muted">
            {description}
          </Text>
        )}
      </div>
      <div className="flex flex-col gap-3 p-4">{children}</div>
    </IndustrialCard>
  )
}
