import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants'
import type { ServerResponse } from '@/features/global/types'
import {
  CATALOG_PAGE_SIZE,
  OFFLINE_MAX_PRELOAD_BRANCHES,
  OFFLINE_MAX_PRELOAD_STORES,
  OFFLINE_PRELOAD_LOCK_NAME,
  PRELOAD_ACTION_TIMEOUT_MS,
} from '@/features/offline/constants/offline.constants'
import type { OfflineLocale } from '@/features/offline/constants/offline.constants'
import {
  clearStoreSnapshots,
  readSessionRecord,
  readSnapshot,
  saveCatalogPage,
  saveSessionRecord,
  saveSnapshot,
} from '@/features/offline/data/offline-snapshots.data'
import type { OfflineStorage } from '@/features/offline/types/offline-storage-port.types'
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types'
import type {
  OfflineCatalogMeta,
  OfflinePosStoreData,
  OfflinePreloadStatus,
  OfflinePreloadStoreStatus,
  OfflineSessionData,
  OfflineStoreAccess,
} from '@/features/offline/types/offline-storage.types'
import type { ServiceWorkerMessage } from '@/features/offline/types/service-worker.types'
import { buildCatalogRecord } from '@/features/offline/utils/build-catalog-record'
import { notifyOfflineCatalogChanged } from '@/features/offline/utils/catalog-change-notifier'
import { isNotAuthenticated, isStoreAccessRefusal } from '@/features/offline/utils/is-access-refusal'
import { listLostStoreDocumentUrls } from '@/features/offline/utils/list-store-document-urls'
import {
  captureOfflineEpoch,
  isEpochCurrent,
  isOfflineClosing,
} from '@/features/offline/utils/offline-lifecycle'
import { shouldRunPreload, shouldSkipCatalog } from '@/features/offline/utils/should-run-preload'
import type { ConnectionHints } from '@/features/offline/utils/should-run-preload'
import type { PosOfflineCatalogPage } from '@/features/sales/types/pos-offline-catalog.types'
import type { PosStartup, PosStoreData } from '@/features/sales/types/pos-startup.types'
import type { PosTopProduct } from '@/features/sales/types/pos.types'

/** The server actions the preload calls (injected, so the tests use fakes). */
export interface OfflinePreloadActions {
  getOfflineSession(): Promise<ServerResponse<OfflineSessionData>>
  getPosStartup(input: { rememberedStoreId: string | null }): Promise<ServerResponse<PosStartup>>
  getPosStoreData(input: {
    storeId: string
    sections: Array<'branches' | 'checkoutSettings' | 'nextSaleNumber' | 'paymentMethods'>
    branchId?: string
  }): Promise<ServerResponse<PosStoreData>>
  getTopProducts(storeId: string): Promise<ServerResponse<PosTopProduct[]>>
  getPosOfflineCatalog(input: { storeId: string; cursor: string | null; limit: number }): Promise<ServerResponse<PosOfflineCatalogPage>>
}

/** The part of `navigator.locks` that is used. */
export interface PreloadLockManager {
  request<T>(name: string, options: { ifAvailable: boolean }, callback: (lock: object | null) => Promise<T>): Promise<T>
}

export interface RunOfflinePreloadParams {
  locale: OfflineLocale
  /** Id of the person according to the local session; if the server answers another one, nothing is saved. */
  expectedOwnerId: string | null
  /** Store the POS remembers for this person (it goes first when there are more than the cap). */
  rememberedStoreId?: string | null
  /** The person asked for it: ignores the 6 h interval. */
  force?: boolean
  storage: OfflineStorage
  actions: OfflinePreloadActions
  /** Sends a message to the service worker (`sendServiceWorkerMessage`); the answer is not used. */
  sendMessage: (message: ServiceWorkerMessage) => Promise<unknown>
  /**
   * Whether a service worker is registered. A `null` answer to `DELETE_DOCS` means "failed" only when there is one
   * (with none there is nothing saved to delete). Unset: no worker.
   */
  hasServiceWorker?: () => Promise<boolean>
  now?: () => number
  connection?: ConnectionHints | null
  /**
   * `false` when there is no session cookie any more (checked before every call and write): another tab signed out
   * and this one cannot hear it (no `BroadcastChannel`, or it was frozen). Unset: not checked.
   */
  hasSession?: () => boolean
  /** Longest an action may take before it counts as "no response"; defaults to `PRELOAD_ACTION_TIMEOUT_MS`. */
  actionTimeoutMs?: number
  /** `navigator.locks`; `null` when the browser has none (the preload is idempotent, it runs anyway). */
  locks?: PreloadLockManager | null
}

export type RunOfflinePreloadResult =
  | { status: 'done'; stores: Record<string, OfflinePreloadStoreStatus> }
  | { status: 'skipped'; reason: 'closing' | 'locked' | 'fresh' }
  /** The epoch changed (a sign-out started or ended): it stopped and wrote nothing more. */
  | { status: 'aborted' }
  | {
      status: 'failed'
      /**
       * `storage`: a write failed (quota, private mode). `server`: an action answered an error that is not a refusal
       * of access. Either way nothing says "done", so the next start tries again.
       */
      reason: 'not-authenticated' | 'owner-mismatch' | 'no-response' | 'storage' | 'server' | 'error'
    }

/** Thrown inside the run when the epoch changed; caught at the top and turned into `aborted`. */
class EpochChangedError extends Error {
  constructor() {
    super('offline epoch changed')
  }
}

class NoResponseError extends Error {}

/** A write to the device failed (or a read the preload needs): the run cannot say it saved everything. */
class StorageWriteError extends Error {}

/** An action answered an error that is not a refusal of access (a timeout, a 500, a lock wait). */
class ServerError extends Error {}

/** An action refused access to one store: that store is skipped and cleared, the run goes on. */
class AccessRefusedError extends Error {}

/** An action answered "no valid session" mid-run: the run stops, nothing is cleared or written. */
class NotAuthenticatedError extends Error {}

function defaultLocks(): PreloadLockManager | null {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) {
    return null
  }

  return navigator.locks as unknown as PreloadLockManager
}

/** Remembered store first, then the order of the session; at most `limit`. */
function orderStores(stores: OfflineStoreAccess[], rememberedStoreId: string | null | undefined, limit: number): OfflineStoreAccess[] {
  const remembered = stores.find((store) => store.id === rememberedStoreId)
  const rest = stores.filter((store) => store.id !== remembered?.id)

  return (remembered ? [remembered, ...rest] : rest).slice(0, limit)
}

/**
 * Pages to save: the "no connection" screen, the dashboard, the POS, and the home of each store: `operations` for
 * a store the person owns, the bare store home (what an employee sees; the owner is redirected from it) otherwise.
 */
export function listPreloadDocuments(locale: OfflineLocale, stores: OfflineStoreAccess[]): string[] {
  const urls = [`/${locale}/offline`, `/${locale}/dashboard`, `/${locale}/new-sale`]

  for (const store of stores) {
    urls.push(
      store.role === 'OWNER' ? `/${locale}/stores/${store.subdomain}/operations` : `/${locale}/stores/${store.subdomain}`
    )
  }

  return urls
}

function storeDataValue(data: PosStoreData): OfflinePosStoreData {
  return {
    branches: data.branches?.ok ? data.branches.value : null,
    checkoutSettings: data.checkoutSettings?.ok ? data.checkoutSettings.value : null,
    nextSaleNumber: data.nextSaleNumber?.ok ? data.nextSaleNumber.value : null,
  }
}

/**
 * Run Offline Preload (spec 4.6)
 *
 * After sign-in, with a connection: saves on the device the session, the pages (`PRECACHE_DOCS`) and, for each
 * store the person can sell in (up to `OFFLINE_MAX_PRELOAD_STORES`): the store data, the payment methods of each
 * branch, the top products and the whole sellable catalog. One action at a time. Writes `preload:status` last.
 *
 * - Inside the Web Lock `lanzate-offline-preload` (`ifAvailable`): two tabs do not run it at once.
 * - Captures the epoch when it starts and checks it after every `await` and before every write: if a sign-out
 *   started or ended meanwhile, it stops without writing (an action that comes back after the clearing ended
 *   sees another epoch). It does not start while `isOfflineClosing()`.
 * - Never throws. A network failure, a failed write or an action that answers an error that is not a refusal of access
 *   ends it as `failed` without writing `preload:status`, so it is retried. Only an explicit refusal of access
 *   to one store (`isStoreAccessRefusal`) clears the saved data of that store. A `NOT_AUTHENTICATED` mid-run
 *   (`isNotAuthenticated`) ends it as `failed: 'not-authenticated'`, clearing and writing nothing.
 */
export async function runOfflinePreload(params: RunOfflinePreloadParams): Promise<RunOfflinePreloadResult> {
  if (isOfflineClosing()) {
    return { status: 'skipped', reason: 'closing' }
  }

  const locks = params.locks === undefined ? defaultLocks() : params.locks

  try {
    if (!locks) {
      return await runPreload(params)
    }

    return await locks.request(OFFLINE_PRELOAD_LOCK_NAME, { ifAvailable: true }, async (lock) => {
      if (lock === null) {
        return { status: 'skipped', reason: 'locked' } as const
      }

      return runPreload(params)
    })
  } catch (error) {
    console.warn('[offline] preload failed', error)

    return { status: 'failed', reason: 'error' }
  }
}

async function runPreload(params: RunOfflinePreloadParams): Promise<RunOfflinePreloadResult> {
  const { storage, actions } = params
  const now = params.now ?? Date.now
  const epoch = captureOfflineEpoch()

  const assertCurrent = () => {
    if (!isEpochCurrent(epoch) || (params.hasSession && !params.hasSession())) {
      throw new EpochChangedError()
    }
  }

  const actionTimeoutMs = params.actionTimeoutMs ?? PRELOAD_ACTION_TIMEOUT_MS

  /** An action call: a rejection or a timeout is "no response" (network); the epoch is checked when it comes back. */
  const call = async <T>(run: () => Promise<ServerResponse<T>>): Promise<ServerResponse<T>> => {
    assertCurrent()

    let response: ServerResponse<T>
    let timer: ReturnType<typeof setTimeout> | null = null

    try {
      response = await Promise.race([
        run(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('action timed out')), actionTimeoutMs)
        }),
      ])
    } catch {
      assertCurrent()
      throw new NoResponseError()
    } finally {
      if (timer) {
        clearTimeout(timer)
      }
    }

    assertCurrent()

    return response
  }

  /** A write: the epoch is checked right before and right after. A write that fails stops the run. */
  const write = async (run: () => Promise<boolean>): Promise<void> => {
    assertCurrent()

    const ok = await run()

    assertCurrent()

    if (!ok) {
      throw new StorageWriteError()
    }
  }

  try {
    // 1. The session.
    const sessionResponse = await call(() => actions.getOfflineSession())

    if (sessionResponse.hasError || !sessionResponse.payload) {
      return { status: 'failed', reason: sessionResponse.message === AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED ? 'not-authenticated' : 'error' }
    }

    const session = sessionResponse.payload
    const ownerId = session.ownerId

    if (params.expectedOwnerId && params.expectedOwnerId !== ownerId) {
      return { status: 'failed', reason: 'owner-mismatch' }
    }

    // What the device knew before this run (same person only): the stores lost since then lose their saved pages too.
    const previousRecord = await readSessionRecord(storage)

    assertCurrent()

    const previousStores = previousRecord && previousRecord.ownerId === ownerId ? previousRecord.stores : []

    // Before the new record is saved: once it is, the lost stores are no longer in `previousStores` and a delete that
    // did not happen would never be asked again. A failed delete (with a worker) stops the run, the old record stays.
    const lostDocUrls = listLostStoreDocumentUrls(previousStores, session.stores)

    if (lostDocUrls.length > 0) {
      const deleted = await params.sendMessage({ type: 'DELETE_DOCS', urls: lostDocUrls })

      assertCurrent()

      if (deleted === null && params.hasServiceWorker && (await params.hasServiceWorker())) {
        assertCurrent()
        throw new NoResponseError()
      }
    }

    await write(() =>
      saveSessionRecord(
        {
          key: 'session',
          ownerId,
          email: session.email,
          locale: params.locale,
          stores: session.stores,
          validatedAt: session.generatedAt,
        },
        storage
      )
    )

    // Decide with what the last preload left (`preload:status` of this owner).
    const lastStatus = (await readSnapshot<OfflinePreloadStatus>(OFFLINE_KEYS.preloadStatus, ownerId, storage))?.value ?? null

    assertCurrent()

    const storeIds = session.stores.map((store) => store.id)

    if (
      !shouldRunPreload({
        now: now(),
        lastStatus,
        ownerId,
        locale: params.locale,
        storeIds,
        force: params.force,
      })
    ) {
      return { status: 'skipped', reason: 'fresh' }
    }

    const sellable = orderStores(
      session.stores.filter((store) => store.canSell),
      params.rememberedStoreId,
      OFFLINE_MAX_PRELOAD_STORES
    )
    const statuses: Record<string, OfflinePreloadStoreStatus> = {}

    // Stores that were saved before and can no longer be sold in (access lost, or removed from the list).
    for (const previousId of Object.keys(lastStatus?.stores ?? {})) {
      if (!session.stores.some((store) => store.id === previousId && store.canSell)) {
        await write(() => clearStoreSnapshots(previousId, storage, assertCurrent))
      }
    }

    for (const store of session.stores) {
      if (!store.canSell) {
        await write(() => clearStoreSnapshots(store.id, storage, assertCurrent))
        statuses[store.id] = { status: 'skipped', reason: 'access' }
      }
    }

    // 2. The pages (the service worker keeps its own generation: a clearing in the middle discards them).
    const docStores = orderStores(session.stores, params.rememberedStoreId, OFFLINE_MAX_PRELOAD_STORES)

    assertCurrent()

    await params.sendMessage({ type: 'PRECACHE_DOCS', urls: listPreloadDocuments(params.locale, docStores) })
    assertCurrent()

    // 3. The stores the POS needs. `pos:stores` and the data of the first store come from one startup answer.
    let seededStoreId: string | null = null
    let seededData: OfflinePosStoreData | null = null

    if (sellable.length > 0) {
      const startup = await call(() => actions.getPosStartup({ rememberedStoreId: sellable[0].id }))

      if (isNotAuthenticated(startup)) {
        throw new NotAuthenticatedError()
      }

      if (startup.hasError || !startup.payload) {
        throw new ServerError()
      }

      const posStores = startup.payload.stores

      await write(() => saveSnapshot(OFFLINE_KEYS.posStores, ownerId, posStores, storage))

      if (startup.payload.storeId && startup.payload.data) {
        seededStoreId = startup.payload.storeId
        seededData = storeDataValue(startup.payload.data)
      }
    } else {
      // Nothing left to sell in: the saved list of stores would still offer the ones that were lost.
      await write(() => storage.deleteRecord('kv', OFFLINE_KEYS.posStores))
    }

    const skipCatalog = shouldSkipCatalog(params.connection)

    for (const store of sellable) {
      statuses[store.id] = await preloadStore({
        store,
        ownerId,
        seededData: seededStoreId === store.id ? seededData : null,
        skipCatalog,
        storage,
        actions,
        call,
        write,
        assertCurrent,
        now,
      })
    }

    // 4. The result, last: a run that failed or was cut never leaves a "done" status behind.
    const status: OfflinePreloadStatus = {
      ownerId,
      locale: params.locale,
      storeIds,
      finishedAt: new Date(now()).toISOString(),
      stores: statuses,
    }

    await write(() => saveSnapshot(OFFLINE_KEYS.preloadStatus, ownerId, status, storage))

    return { status: 'done', stores: statuses }
  } catch (error) {
    if (error instanceof EpochChangedError) {
      return { status: 'aborted' }
    }

    if (error instanceof NoResponseError) {
      return { status: 'failed', reason: 'no-response' }
    }

    if (error instanceof StorageWriteError) {
      return { status: 'failed', reason: 'storage' }
    }

    if (error instanceof NotAuthenticatedError) {
      return { status: 'failed', reason: 'not-authenticated' }
    }

    if (error instanceof ServerError) {
      return { status: 'failed', reason: 'server' }
    }

    console.warn('[offline] preload failed', error)

    return { status: 'failed', reason: 'error' }
  }
}

interface PreloadStoreInput {
  store: OfflineStoreAccess
  ownerId: string
  seededData: OfflinePosStoreData | null
  skipCatalog: boolean
  storage: OfflineStorage
  actions: OfflinePreloadActions
  call: <T>(run: () => Promise<ServerResponse<T>>) => Promise<ServerResponse<T>>
  write: (run: () => Promise<boolean>) => Promise<void>
  assertCurrent: () => void
  now: () => number
}

/**
 * The payload of an answer. An explicit refusal of access to the store throws `AccessRefusedError` (the store is
 * skipped and cleared); "no session" throws `NotAuthenticatedError` (the run stops, nothing is cleared); any other
 * error, or an answer without payload, throws `ServerError` (the run stops, what is saved stays).
 */
function payloadOrThrow<T>(response: ServerResponse<T>): T {
  if (isNotAuthenticated(response)) {
    throw new NotAuthenticatedError()
  }

  if (isStoreAccessRefusal(response)) {
    throw new AccessRefusedError()
  }

  if (response.hasError || response.payload === null || response.payload === undefined) {
    throw new ServerError()
  }

  return response.payload
}

/** One store: data, payment methods per branch, top products and catalog. A refusal skips it and clears it. */
async function preloadStore(input: PreloadStoreInput): Promise<OfflinePreloadStoreStatus> {
  const { store, storage, write, assertCurrent } = input

  try {
    return await preloadStoreParts(input)
  } catch (error) {
    if (!(error instanceof AccessRefusedError)) {
      throw error
    }

    await write(() => clearStoreSnapshots(store.id, storage, assertCurrent))

    return { status: 'skipped', reason: 'access' }
  }
}

async function preloadStoreParts(input: PreloadStoreInput): Promise<OfflinePreloadStoreStatus> {
  const { store, ownerId, storage, actions, call, write } = input

  let storeData = input.seededData

  if (!storeData) {
    const response = await call(() =>
      actions.getPosStoreData({ storeId: store.id, sections: ['branches', 'checkoutSettings', 'nextSaleNumber'] })
    )

    storeData = storeDataValue(payloadOrThrow(response))
  }

  const savedStoreData = storeData

  await write(() => saveSnapshot(OFFLINE_KEYS.posStoreData(store.id), ownerId, savedStoreData, storage))

  for (const branch of (storeData.branches ?? []).slice(0, OFFLINE_MAX_PRELOAD_BRANCHES)) {
    const response = await call(() =>
      actions.getPosStoreData({ storeId: store.id, sections: ['paymentMethods'], branchId: branch.id })
    )
    const methods = payloadOrThrow(response)

    if (methods.paymentMethods?.ok) {
      const rows = methods.paymentMethods.value

      await write(() => saveSnapshot(OFFLINE_KEYS.posMethods(store.id, branch.id), ownerId, rows, storage))
    }
  }

  const products = payloadOrThrow(await call(() => actions.getTopProducts(store.id)))

  await write(() => saveSnapshot(OFFLINE_KEYS.posTop(store.id), ownerId, products, storage))

  if (input.skipCatalog) {
    return { status: 'ok', reason: 'saveData' }
  }

  return preloadCatalog(input)
}

/**
 * The catalog, page by page. A page that does not save, or an error that is not a refusal, stops the run before
 * `catalog:meta` is written, so a partial catalog is never called complete. Products no longer sellable are removed
 * at the end, in one transaction.
 */
async function preloadCatalog(input: PreloadStoreInput): Promise<OfflinePreloadStoreStatus> {
  const { store, ownerId, storage, actions, call, write, assertCurrent } = input
  const seen = new Set<string>()
  let cursor: string | null = null

  for (;;) {
    const pageCursor: string | null = cursor
    const response: ServerResponse<PosOfflineCatalogPage> = await call(() =>
      actions.getPosOfflineCatalog({ storeId: store.id, cursor: pageCursor, limit: CATALOG_PAGE_SIZE })
    )

    const page = payloadOrThrow(response)
    const savedAt = page.generatedAt
    const records = page.products.map((product) => buildCatalogRecord(product, { storeId: store.id, ownerId, savedAt }))

    await write(() => saveCatalogPage(records, storage))

    for (const record of records) {
      seen.add(record.productId)
    }

    if (!page.nextCursor) {
      break
    }

    cursor = page.nextCursor
  }

  // Complete: what the store no longer sells (archived, deleted) goes away (keys only, one transaction).
  assertCurrent()

  const keys = await storage.getCatalogKeysByStore(store.id)

  assertCurrent()

  if (keys === null) {
    throw new StorageWriteError()
  }

  const leftovers = keys.filter((key) => !(Array.isArray(key) && seen.has(String(key[1]))))

  if (leftovers.length > 0) {
    await write(() => storage.deleteRecords('catalog', leftovers))
    notifyOfflineCatalogChanged(store.id)
  }

  const meta: OfflineCatalogMeta = { productCount: seen.size, complete: true }

  await write(() => saveSnapshot(OFFLINE_KEYS.catalogMeta(store.id), ownerId, meta, storage))

  return { status: 'ok', productCount: seen.size }
}
