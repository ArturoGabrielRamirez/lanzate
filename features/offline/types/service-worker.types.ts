/**
 * Messages the page sends to the service worker (over a `MessageChannel`: the answer goes through `ports[0]`)
 * and their answers. See spec 4.3.
 */

export type ServiceWorkerLocale = 'es' | 'en'

export interface SetOwnerMessage {
  type: 'SET_OWNER'
  ownerId: string
  locale: ServiceWorkerLocale
}

export interface PrecacheDocsMessage {
  type: 'PRECACHE_DOCS'
  /** Final URLs, always with the locale (never a bare `/dashboard`). */
  urls: string[]
}

export interface ClearDocsMessage {
  type: 'CLEAR_DOCS'
}

export interface DeleteDocsMessage {
  type: 'DELETE_DOCS'
  /** Final URLs of saved pages (with the locale) to forget, e.g. the homes of a store the person lost. */
  urls: string[]
}

export interface GetStatusMessage {
  type: 'GET_STATUS'
}

export interface GetServeInfoMessage {
  type: 'GET_SERVE_INFO'
}

export type ServiceWorkerMessage =
  | SetOwnerMessage
  | PrecacheDocsMessage
  | ClearDocsMessage
  | DeleteDocsMessage
  | GetStatusMessage
  | GetServeInfoMessage

export interface SetOwnerResponse {
  changed: boolean
}

export interface PrecacheDocsResponse {
  saved: string[]
  skipped: Array<{ url: string; reason: string }>
}

export type ClearDocsResponse = Record<string, never>

export interface DeleteDocsResponse {
  /** Saved pages that were removed. */
  deleted: number
}

export interface GetStatusResponse {
  buildId: string
  staticCached: number
  staticTotal: number
  docs: Array<{ url: string; savedAt: string | null }>
}

export interface GetServeInfoResponse {
  fromCache: boolean
  savedAt: string | null
}

export interface ServiceWorkerResponseMap {
  SET_OWNER: SetOwnerResponse
  PRECACHE_DOCS: PrecacheDocsResponse
  CLEAR_DOCS: ClearDocsResponse
  DELETE_DOCS: DeleteDocsResponse
  GET_STATUS: GetStatusResponse
  GET_SERVE_INFO: GetServeInfoResponse
}

/** What `classifyRequest` decides for a request. */
export type RequestKind = 'document-allowed' | 'document-private' | 'static' | 'image' | 'ignore'
