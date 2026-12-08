import { Bookmark, Download, FileText, MessageSquare, Star } from "lucide-react";

export function DashboardStats({
  uploads,
  downloads,
  bookmarks,
  rating,
  comments,
}: {
  uploads: number;
  downloads: number;
  bookmarks: number;
  rating: number;
  comments: number;
}) {
  const items = [
    { label: "Uploads", value: uploads.toString(), icon: FileText },
    { label: "Downloads earned", value: downloads.toString(), icon: Download },
    { label: "Saved", value: bookmarks.toString(), icon: Bookmark },
    {
      label: "Avg rating",
      value: rating > 0 ? rating.toFixed(1) : "—",
      icon: Star,
    },
    { label: "Comments", value: comments.toString(), icon: MessageSquare },
  ];

  return (
    <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => (
        <div key={item.label} className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </div>
          <dd className="mt-2 text-2xl font-bold tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
