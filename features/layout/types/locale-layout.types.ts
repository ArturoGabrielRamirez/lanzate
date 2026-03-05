import type {
  AppLayoutProps,
  AppLayoutPropsWithParams,
  AppMetadataProps,
} from '@/features/layout/types/app-router-props.types'
import type { LocaleParams } from '@/features/layout/types/route-params.types'

export type LocaleLayoutProps = AppLayoutProps<LocaleParams>
export type LocaleLayoutPropsWithParams = AppLayoutPropsWithParams<LocaleParams>
export type LocaleMetadataProps = AppMetadataProps<LocaleParams>
