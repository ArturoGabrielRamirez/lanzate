import type { RouteParams } from '@/features/layout/types/app-router-props.types'

export type LocaleParams = RouteParams & { locale: string }
export type SubdomainParams = RouteParams & { subdomain: string }

export type LocaleSubdomainParams = LocaleParams & SubdomainParams

