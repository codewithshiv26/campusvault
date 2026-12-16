import type { ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  notice,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  notice?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div>
      <div className="border-b pb-5">
        <p className="font-mono text-[11px] text-muted-foreground">
          CampusVault / account
        </p>
        <h1 className="mt-2 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {subtitle}
        </p>
      </div>
      <div className="mt-6 space-y-5">
        {notice}
        {children}
      </div>
      {footer ? (
        <div className="mt-6 border-t pt-4 text-sm text-muted-foreground">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export function AuthNotice({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="rounded-[4px] border border-emerald-600/30 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-300"
    >
      {children}
    </div>
  );
}

export function AuthError({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-[4px] border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
    >
      {children}
    </div>
  );
}
