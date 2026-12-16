import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { AuthCard, AuthError, AuthNotice } from "@/components/auth-card";
import { getSession } from "@/lib/session";
import { safeNextPath } from "@/lib/utils";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string;
    verified?: string;
    registered?: string;
    reset?: string;
  }>;
}) {
  const session = await getSession();
  if (session) redirect("/dashboard");

  const params = await searchParams;
  const next =
    typeof params.next === "string" ? safeNextPath(params.next) : undefined;

  let notice = null;
  if (params.verified) {
    notice = <AuthNotice>Your email is verified. Sign in to continue.</AuthNotice>;
  } else if (params.registered) {
    notice = (
      <AuthNotice>
        Account created. Check your email for the verification link, then sign in.
      </AuthNotice>
    );
  } else if (params.reset) {
    notice = (
      <AuthNotice>Password updated. Sign in with your new password.</AuthNotice>
    );
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to upload, bookmark and rate resources."
      notice={notice}
      footer={
        <span>
          New to CampusVault?{" "}
          <Link href="/register" className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">
            Create an account
          </Link>
        </span>
      }
    >
      <LoginForm next={next} />
      {params.next ? (
        <div className="text-xs">
          <AuthError>You need an account to access that page.</AuthError>
        </div>
      ) : null}
    </AuthCard>
  );
}
