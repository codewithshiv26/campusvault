export default function BookmarksLoading() {
  return (
    <div className="container py-10">
      <div className="h-9 w-56 animate-pulse rounded-[3px] bg-muted" />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-[4px] border"
          >
            <div className="h-36 animate-pulse bg-muted" />
            <div className="space-y-3 p-4">
              <div className="h-4 w-4/5 animate-pulse rounded-[2px] bg-muted" />
              <div className="h-3 w-full animate-pulse rounded-[2px] bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
