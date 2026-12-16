export default function DashboardLoading() {
  return (
    <div className="container py-10">
      <div className="h-7 w-64 animate-pulse rounded-[2px] bg-muted" />
      <div className="mt-2 h-4 w-80 max-w-full animate-pulse rounded-[2px] bg-muted" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-[4px] border bg-muted/40"
          />
        ))}
      </div>
      <div className="mt-10 space-y-3">
        <div className="h-5 w-40 animate-pulse rounded bg-muted" />
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-16 animate-pulse rounded-[4px] border bg-muted/40"
          />
        ))}
      </div>
    </div>
  );
}
