import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/session";
import { getTrackedRepos } from "@/lib/tracked-repos";

// Placeholder: the grouped PR inbox arrives in step 2.
async function TrackedList() {
  const auth = await getAuth();
  if (!auth) redirect("/");
  const repos = await getTrackedRepos(auth.user.login);

  if (repos.length === 0) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-muted">You are not tracking any repositories yet.</p>
        <Link href="/settings/repos" className="btn-primary mt-4">
          Choose repositories
        </Link>
      </div>
    );
  }

  return (
    <div className="card divide-y divide-line">
      {repos.map((name) => (
        <div key={name} className="px-4 py-2.5 text-sm">
          {name}
        </div>
      ))}
    </div>
  );
}

export default function InboxPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8">
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-lg font-semibold">Inbox</h1>
        <Link href="/settings/repos" className="btn-secondary">
          Edit repositories
        </Link>
      </div>
      <p className="mb-4 text-sm text-muted">
        Tracked repositories. Grouped pull requests are coming in the next step.
      </p>
      <Suspense fallback={<div className="card h-40 animate-pulse" />}>
        <TrackedList />
      </Suspense>
    </div>
  );
}
