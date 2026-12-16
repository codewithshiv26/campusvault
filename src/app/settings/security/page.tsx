import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ShieldCheck } from "lucide-react";
import { ChangePasswordForm } from "@/components/change-password-form";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Password & security" };

export default async function SecuritySettingsPage() {
  const session = await requireUser("/settings/security");

  return (
    <div className="container max-w-3xl py-8">
      <Link
        href={`/profile/${session.user.id}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Back to profile
      </Link>
      <div className="mt-4 border-b pb-5">
        <div className="border-l-2 border-brand pl-4">
          <p className="font-mono text-[11px] text-muted-foreground">
            Account / security
          </p>
          <h1 className="mt-1 flex items-center gap-2 font-serif text-3xl font-semibold tracking-[-0.015em]">
            <ShieldCheck className="h-6 w-6 text-brand" /> Password &amp;
            security
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Changing your password signs you out on every other device.
          </p>
        </div>
      </div>

      <section className="mt-8 rounded-[4px] border bg-card p-5">
        <h2 className="border-b pb-2 font-serif text-base font-semibold">
          Change password
        </h2>
        <div className="mt-4">
          <ChangePasswordForm />
        </div>
      </section>

      <p className="mt-6 text-sm text-muted-foreground">
        <Link href="/settings/profile" className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">
          Edit your public profile
        </Link>{" "}
        ·{" "}
        <Link href="/forgot-password" className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">
          Reset via email instead
        </Link>
      </p>
    </div>
  );
}
