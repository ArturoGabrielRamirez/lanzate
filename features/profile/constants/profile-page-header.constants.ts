export interface ProfileSegmentConfig {
  title: string
  label: string
}

export function getProfileSegmentConfig(t: (key: string) => string): Record<string, ProfileSegmentConfig> {
  return {
    "":      { title: t('profile'), label: t('profile') },
    billing: { title: t('billing'), label: t('billing') },
  }
}
