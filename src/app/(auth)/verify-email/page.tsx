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
          <Link href="/login" className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">
            Sign in
          </Link>
        </span>
      }
    >
      <div className="flex justify-center py-2">
        <div className="grid h-14 w-14 place-items-center rounded-[3px] border bg-secondary text-brand">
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
          automatically, so no email is sent.
        </AuthNotice>
      )}
      <ResendVerification />
      <div className="flex justify-center gap-3 text-sm">
        <Link href="/login" className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">
          Go to sign in
        </Link>
        <span className="text-muted-foreground" aria-hidden>/</span>
        <Link href="/forgot-password" className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">
          Reset password
        </Link>
      </div>
    </AuthCard>
  );
}
