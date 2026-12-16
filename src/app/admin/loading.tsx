export default function AdminLoading() {
  return (
    <div className="container py-10">
      <div className="h-9 w-64 animate-pulse rounded-[3px] bg-muted" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-[4px] border bg-muted/40"
          />
        ))}
      </div>
      <div className="mt-10 space-y-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="h-16 animate-pulse rounded-[4px] border bg-muted/40"
          />
        ))}
      </div>
    </div>
  );
}
