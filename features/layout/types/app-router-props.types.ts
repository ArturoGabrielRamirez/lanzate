import type { ReactNode } from 'react'

export type Awaitable<T> = T | Promise<T>

export type RouteParams = Record<string, string | string[]>

type EmptyObject = Record<never, never>
type ParamsProp<P> = [P] extends [void] ? EmptyObject : { params?: Awaitable<P> }
type SlotsProp<S> = [S] extends [void] ? EmptyObject : S

export type AppLayoutProps<
  P extends RouteParams | void = void,
  Slots extends Record<string, ReactNode> | void = void,
> = { children: ReactNode } & ParamsProp<P> & SlotsProp<Slots>

export type AppLayoutPropsWithParams<
  P extends RouteParams,
  Slots extends Record<string, ReactNode> | void = void,
> = Omit<AppLayoutProps<P, Slots>, 'params'> & { params: Awaitable<P> }

export type AppMetadataProps<P extends RouteParams> = { params: Awaitable<P> }
