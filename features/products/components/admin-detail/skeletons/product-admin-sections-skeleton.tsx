export function ProductAdminSectionsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {[44, 80, 96].map((h) => (
        <div key={h} className="rounded-xl border bg-muted/20 p-4 flex flex-col gap-3">
          <div className="h-4 w-28 rounded bg-muted animate-pulse" />
          <div className={`h-${h === 44 ? '10' : h === 80 ? '20' : '24'} rounded-lg bg-muted animate-pulse`} />
        </div>
      ))}
    </div>
  );
}
