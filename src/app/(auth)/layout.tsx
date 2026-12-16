import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="container py-10 sm:py-14">
      <div className="mx-auto grid max-w-4xl overflow-hidden rounded-[6px] border bg-card lg:grid-cols-[0.82fr_1.18fr]">
        <aside className="relative hidden flex-col justify-between border-r bg-secondary/50 p-8 lg:flex">
          <div>
            <Link href="/" className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-[3px] bg-foreground font-serif text-[15px] font-semibold leading-none text-background">
                CV
              </span>
              <span className="font-serif text-lg font-semibold tracking-tight">
                CampusVault
              </span>
            </Link>
            <p className="mt-10 font-mono text-[11px] text-muted-foreground">
              Access desk
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold leading-[1.1] tracking-[-0.015em]">
              A shared archive, not a feed.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Papers and notes are filed once, corrected in public and kept for
              the batches that come after you.
            </p>
          </div>
          <ol className="mt-10 space-y-3 border-t pt-5 text-sm">
            {[
              "Contribute the material you wished you had.",
              "File it under the college, branch and semester it belongs to.",
              "Correct a record with a new version, not a duplicate.",
            ].map((rule, index) => (
              <li key={rule} className="flex gap-3">
                <span className="font-mono text-[11px] text-brand">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-muted-foreground">{rule}</span>
              </li>
            ))}
          </ol>
        </aside>

        <div className="px-5 py-8 sm:px-9 sm:py-10">{children}</div>
      </div>
    </div>
  );
}
