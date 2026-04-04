export function PosSearchResultSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900 p-3 animate-pulse">
      <div className="size-10 shrink-0 rounded-md bg-zinc-800" />
      <div className="flex flex-1 flex-col gap-1.5">
        <div className="h-3 w-3/4 rounded bg-zinc-800" />
        <div className="h-3 w-1/3 rounded bg-zinc-800" />
      </div>
      <div className="h-7 w-14 shrink-0 rounded-md bg-zinc-800" />
    </div>
  )
}
