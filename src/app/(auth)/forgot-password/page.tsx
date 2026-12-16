import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth-forms";
import { AuthCard } from "@/components/auth-card";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Reset your password"
      subtitle="We'll email you a secure link to choose a new password."
      footer={
        <span>
          Remembered it?{" "}
          <Link href="/login" className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">
            Back to sign in
          </Link>
        </span>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
