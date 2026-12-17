"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ExternalLink, UserRound } from "lucide-react";
import {
  Button,
  Input,
  Label,
  Select,
  Spinner,
  Textarea,
} from "@/components/ui";
import { patchJson } from "@/lib/client";
import { initials } from "@/lib/utils";
import type { TaxonomyData } from "@/lib/types";
import { defaultCollegeId } from "@/lib/defaults";

export type ProfileInitial = {
  id: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  collegeId: string | null;
  branchId: string | null;
  semesterId: string | null;
};

export function ProfileSettingsForm({
  initial,
  taxonomy,
}: {
  initial: ProfileInitial;
  taxonomy: TaxonomyData;
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [bio, setBio] = useState(initial.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(initial.avatarUrl ?? "");
  const [collegeId, setCollegeId] = useState(
    initial.collegeId ?? defaultCollegeId(taxonomy),
  );
  const [branchId, setBranchId] = useState(initial.branchId ?? "");
  const [semesterId, setSemesterId] = useState(initial.semesterId ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const branches = collegeId
    ? taxonomy.colleges.find((college) => college.id === collegeId)?.branches ?? []
    : [];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await patchJson("/api/profile", {
        name,
        bio,
        avatarUrl,
        collegeId: collegeId || undefined,
        branchId: branchId || undefined,
        semesterId: semesterId || undefined,
      });
      toast.success("Profile updated.");
      router.refresh();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not update your profile.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-6">
        {error ? (
          <p
            role="alert"
            className="rounded-[4px] border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        <section className="space-y-4 rounded-[4px] border bg-card p-5">
          <h2 className="border-b pb-2 font-serif text-base font-semibold">
            Public profile
          </h2>
          <div className="space-y-1.5">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={80}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              maxLength={280}
              rows={2}
              placeholder="e.g. Final-year CSE student. I upload clean, unit-wise notes."
            />
            <p className="text-xs text-muted-foreground">{bio.length}/280</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="avatarUrl">Avatar image URL</Label>
            <Input
              id="avatarUrl"
              value={avatarUrl}
              onChange={(event) => setAvatarUrl(event.target.value)}
              placeholder="https://res.cloudinary.com/…/avatar.jpg"
              maxLength={500}
              type="url"
            />
            <p className="text-xs text-muted-foreground">
              Paste a public https image URL. Leave empty to use your initials.
            </p>
          </div>
        </section>

        <section className="space-y-4 rounded-[4px] border bg-card p-5">
          <h2 className="border-b pb-2 font-serif text-base font-semibold">
            Academic details
          </h2>
          <div className="space-y-1.5">
            <Label htmlFor="collegeId">College</Label>
            <Select
              id="collegeId"
              value={collegeId}
              onChange={(event) => {
                setCollegeId(event.target.value);
                setBranchId("");
              }}
            >
              <option value="">Not set</option>
              {taxonomy.colleges.map((college) => (
                <option key={college.id} value={college.id}>
                  {college.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="branchId">Branch</Label>
              <Select
                id="branchId"
                value={branchId}
                onChange={(event) => setBranchId(event.target.value)}
                disabled={!collegeId}
              >
                <option value="">Not set</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.code} — {branch.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="semesterId">Semester</Label>
              <Select
                id="semesterId"
                value={semesterId}
                onChange={(event) => setSemesterId(event.target.value)}
              >
                <option value="">Not set</option>
                {taxonomy.semesters.map((semester) => (
                  <option key={semester.id} value={semester.id}>
                    {semester.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={loading}>
            {loading ? <Spinner /> : null}
            {loading ? "Saving…" : "Save profile"}
          </Button>
          <Link
            href={`/profile/${initial.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-[4px] px-4 text-sm text-muted-foreground hover:text-foreground"
          >
            View public profile <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <aside className="h-fit rounded-[4px] border bg-card p-5 lg:sticky lg:top-20">
        <p className="border-b pb-2 font-mono text-[11px] text-muted-foreground">
          Public preview
        </p>
        <div className="mt-4 flex flex-col items-center text-center">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt=""
              className="h-20 w-20 rounded-[3px] border object-cover"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <span className="grid h-20 w-20 place-items-center rounded-[3px] border bg-secondary font-serif text-2xl font-semibold">
              {initials(name || "Student")}
            </span>
          )}
          <p className="mt-3 font-serif text-lg font-semibold">{name || "Your name"}</p>
          <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">
            {bio || "Your bio will appear here."}
          </p>
          <p className="mt-3 flex items-center gap-1 text-[11px] text-muted-foreground">
            <UserRound className="h-3 w-3" /> Visible to other students
          </p>
        </div>
      </aside>
    </form>
  );
}
