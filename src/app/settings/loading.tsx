export default function SettingsLoading() {
  return (
    <div className="container py-8">
      <div className="h-9 w-64 animate-pulse rounded-[3px] bg-muted" />
      <div className="mt-6 max-w-2xl space-y-4 rounded-[4px] border p-6">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-16 animate-pulse rounded-[2px] bg-muted"
          />
        ))}
      </div>
    </div>
  );
}
