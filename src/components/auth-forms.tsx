"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import {
  Button,
  Input,
  Label,
  Select,
  Spinner,
} from "@/components/ui";
import { postJson } from "@/lib/client";
import { safeNextPath } from "@/lib/utils";
import type { TaxonomyData } from "@/lib/types";
import { defaultCollegeId } from "@/lib/defaults";

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-[4px] border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function FormSuccess({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-[4px] border border-emerald-600/30 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-300"
    >
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}

/* -------------------------------------------------------------------------- */
/*                                    Login                                   */
/* -------------------------------------------------------------------------- */

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);
    try {
      await postJson("/api/auth/login", {
        email: form.get("email"),
        password: form.get("password"),
      });
      toast.success("Welcome back!");
      router.push(safeNextPath(next, "/dashboard"));
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={error} />
      <Field label="Email" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@college.edu"
          required
        />
      </Field>
      <Field
        label="Password"
        htmlFor="password"
        hint={
          <Link
            href="/forgot-password"
            className="font-medium text-foreground hover:underline"
          >
            Forgot your password?
          </Link>
        }
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
        />
      </Field>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Spinner /> : null}
        {loading ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Register                                  */
/* -------------------------------------------------------------------------- */

export function RegisterForm({ taxonomy }: { taxonomy: TaxonomyData }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [collegeId, setCollegeId] = useState(defaultCollegeId(taxonomy));
  const [branchId, setBranchId] = useState("");

  const branches = collegeId
    ? taxonomy.colleges.find((college) => college.id === collegeId)?.branches ?? []
    : [];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get("password") !== form.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await postJson<{
        redirect: string;
        verification: { required: boolean };
      }>("/api/auth/register", {
        name: form.get("name"),
        email: form.get("email"),
        password: form.get("password"),
        collegeId: form.get("collegeId") || undefined,
        branchId: form.get("branchId") || undefined,
        semesterId: form.get("semesterId") || undefined,
      });
      if (data.verification.required) {
        toast.success("Account created. Check your email to verify it.");
        router.push("/login?registered=1");
      } else {
        toast.success("Account created — welcome to CampusVault!");
        router.push(data.redirect || "/dashboard");
      }
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={error} />
      <Field label="Full name" htmlFor="name">
        <Input
          id="name"
          name="name"
          autoComplete="name"
          placeholder="Aarav Sharma"
          minLength={2}
          maxLength={80}
          required
        />
      </Field>
      <Field label="College email" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@college.edu"
          required
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Password" htmlFor="password" hint="Min 8 chars, 1 letter + 1 number.">
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            minLength={8}
            required
          />
        </Field>
        <Field label="Confirm password" htmlFor="confirmPassword">
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            minLength={8}
            required
          />
        </Field>
      </div>

      <div className="rounded-[4px] border bg-secondary/40 p-3">
        <p className="mb-3 text-xs font-medium text-muted-foreground">
          Optional — helps us show the right papers.
        </p>
        <div className="space-y-3">
          <Field label="College" htmlFor="collegeId">
            <Select
              id="collegeId"
              name="collegeId"
              value={collegeId}
              onChange={(event) => {
                setCollegeId(event.target.value);
                setBranchId("");
              }}
            >
              <option value="">Select your college</option>
              {taxonomy.colleges.map((college) => (
                <option key={college.id} value={college.id}>
                  {college.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Branch" htmlFor="branchId">
              <Select
                id="branchId"
                name="branchId"
                value={branchId}
                onChange={(event) => setBranchId(event.target.value)}
                disabled={!collegeId}
              >
                <option value="">Select branch</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.code} — {branch.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Semester" htmlFor="semesterId">
              <Select id="semesterId" name="semesterId" defaultValue="">
                <option value="">Select semester</option>
                {taxonomy.semesters.map((semester) => (
                  <option key={semester.id} value={semester.id}>
                    {semester.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
      </div>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Spinner /> : null}
        {loading ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-xs text-muted-foreground">
        By creating an account you agree to keep uploads respectful and
        accurate. You can delete your uploads at any time.
      </p>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Forgot password                               */
/* -------------------------------------------------------------------------- */

export function ForgotPasswordForm() {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);
    try {
      await postJson("/api/auth/forgot-password", { email: form.get("email") });
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <FormSuccess message="If an account exists for that email, a reset link is on its way. Check your inbox (and spam folder)." />
        <p className="text-sm text-muted-foreground">
          In local development without SMTP configured, the reset link is
          printed in the server terminal.
        </p>
        <Link href="/login" className="text-sm font-medium hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={error} />
      <Field label="Email" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@college.edu"
          required
        />
      </Field>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Spinner /> : null}
        {loading ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Reset password                               */
/* -------------------------------------------------------------------------- */

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get("password") !== form.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await postJson("/api/auth/reset-password", {
        token,
        password: form.get("password"),
      });
      toast.success("Password updated. Sign in with your new password.");
      router.push("/login?reset=1");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={error} />
      <Field label="New password" htmlFor="password" hint="Min 8 chars, 1 letter + 1 number.">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmPassword">
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </Field>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Spinner /> : null}
        {loading ? "Updating…" : "Update password"}
      </Button>
    </form>
  );
}
