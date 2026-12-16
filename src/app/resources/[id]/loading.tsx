export default function ResourceDetailLoading() {
  return (
    <div className="container py-8">
      <div className="space-y-1.5">
        <div className="h-3 w-64 animate-pulse rounded-[2px] bg-muted" />
        <div className="h-9 w-2/3 animate-pulse rounded-[3px] bg-muted" />
        <div className="h-3 w-80 max-w-full animate-pulse rounded-[2px] bg-muted" />
      </div>
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <div className="overflow-hidden rounded-[4px] border">
            <div className="h-64 animate-pulse bg-muted" />
            <div className="space-y-3 p-5">
              <div className="h-4 w-1/2 animate-pulse rounded-[2px] bg-muted" />
              <div className="h-3 w-full animate-pulse rounded-[2px] bg-muted" />
            </div>
          </div>
          <div className="space-y-4 rounded-[4px] border bg-card p-5">
            <div className="h-4 w-40 animate-pulse rounded-[2px] bg-muted" />
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="h-3 w-full animate-pulse rounded-[2px] bg-muted"
              />
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <div className="h-40 animate-pulse rounded-[4px] border bg-muted/40" />
          <div className="h-32 animate-pulse rounded-[4px] border bg-muted/40" />
        </div>
      </div>
    </div>
  );
}
