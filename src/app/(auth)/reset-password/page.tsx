import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth-forms";
import { AuthCard, AuthError } from "@/components/auth-card";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <AuthCard
        title="Invalid reset link"
        subtitle="This link is missing its token. Request a fresh one."
        footer={
          <Link href="/login" className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">
            Back to sign in
          </Link>
        }
      >
        <AuthError>
          Password reset links expire after 60 minutes and can only be used
          once.
        </AuthError>
        <Link
          href="/forgot-password"
          className="inline-flex text-sm font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
        >
          Request a new reset link
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      subtitle="Pick something strong that you don't use elsewhere."
      footer={
        <Link href="/login" className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">
          Back to sign in
        </Link>
      }
    >
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
