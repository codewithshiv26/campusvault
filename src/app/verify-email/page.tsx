import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck, MailWarning } from "lucide-react";
import { AuthCard, AuthError, AuthNotice } from "@/components/auth-card";
import { ResendVerification } from "@/components/resend-verification";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const failed = Boolean(error);

  return (
    <AuthCard
      title={failed ? "That link didn't work" : "Check your inbox"}
      subtitle={
        failed
          ? "The verification link is invalid, expired, or already used."
          : "We sent you a verification link. Click it to activate your account."
      }
      footer={
        <span>
          Already verified?{" "}
          <Link href="/login" className="font-medium text-foreground hover:underline">
            Sign in
          </Link>
        </span>
      }
    >
      <div className="flex justify-center py-2">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
          {failed ? (
            <MailWarning className="h-8 w-8" />
          ) : (
            <MailCheck className="h-8 w-8" />
          )}
        </div>
      </div>
      {failed ? (
        <AuthError>
          The link may have expired. Enter your email below to request a fresh
          one.
        </AuthError>
      ) : (
        <AuthNotice>
          In local development without SMTP configured, accounts are verified
          automatically and the link is printed in the server terminal.
        </AuthNotice>
      )}
      <ResendVerification />
      <div className="flex justify-center gap-3 text-sm">
        <Link href="/login" className="font-medium hover:underline">
          Go to sign in
        </Link>
        <span className="text-muted-foreground">·</span>
        <Link href="/forgot-password" className="font-medium hover:underline">
          Reset password
        </Link>
      </div>
    </AuthCard>
  );
}
