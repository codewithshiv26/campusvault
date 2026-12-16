export default function Loading() {
  return (
    <div className="container py-16">
      <div className="mx-auto max-w-5xl animate-pulse space-y-6">
        <div className="h-3 w-36 rounded-[2px] bg-muted" />
        <div className="h-10 w-2/3 rounded-[3px] bg-muted" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="space-y-3 rounded-[4px] border p-4"
            >
              <div className="aspect-[16/9] rounded-[3px] bg-muted" />
              <div className="h-4 w-3/4 rounded-[2px] bg-muted" />
              <div className="h-3 w-full rounded-[2px] bg-muted" />
              <div className="h-3 w-1/2 rounded-[2px] bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
