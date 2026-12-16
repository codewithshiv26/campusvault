import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth-forms";
import { AuthCard } from "@/components/auth-card";
import { getSession } from "@/lib/session";
import { getTaxonomy } from "@/lib/taxonomy";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage() {
  const session = await getSession();
  if (session) redirect("/dashboard");
  const taxonomy = await getTaxonomy();

  return (
    <AuthCard
      title="Create your account"
      subtitle="Free for every student. Share notes, find PYQs, help your batch."
      footer={
        <span>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">
            Sign in
          </Link>
        </span>
      }
    >
      <RegisterForm taxonomy={taxonomy} />
    </AuthCard>
  );
}
