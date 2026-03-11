export interface ProfileSegmentConfig {
  title: string
  label: string
}

export const PROFILE_SEGMENT_CONFIG: Record<string, ProfileSegmentConfig> = {
  "":      { title: "Perfil",      label: "Perfil" },
  billing: { title: "Facturación", label: "Facturación" },
} as const

export function getProfileSegmentConfig(t: (key: string) => string): Record<string, ProfileSegmentConfig> {
  return {
    "":      { title: t('profile'), label: t('profile') },
    billing: { title: t('billing'), label: t('billing') },
  }
}
