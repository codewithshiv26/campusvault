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
      <div className="mt-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
          <ShieldCheck className="h-6 w-6" /> Password &amp; security
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Changing your password signs you out on every other device.
        </p>
      </div>

      <section className="mt-8 rounded-xl border bg-card p-6">
        <h2 className="text-sm font-semibold">Change password</h2>
        <div className="mt-4">
          <ChangePasswordForm />
        </div>
      </section>

      <p className="mt-6 text-sm text-muted-foreground">
        <Link href="/settings/profile" className="font-medium hover:underline">
          Edit your public profile
        </Link>{" "}
        ·{" "}
        <Link href="/forgot-password" className="font-medium hover:underline">
          Reset via email instead
        </Link>
      </p>
    </div>
  );
}
