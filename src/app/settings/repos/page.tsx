import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/session";
import { listUserRepos } from "@/lib/github";
import { getTrackedRepos } from "@/lib/tracked-repos";
import { RepoPicker } from "./RepoPicker";

async function Picker() {
  const auth = await getAuth();
  if (!auth) redirect("/");
  const [repos, tracked] = await Promise.all([
    listUserRepos(auth.token),
    getTrackedRepos(auth.user.login),
  ]);
  return <RepoPicker repos={repos} initial={tracked} />;
}

export default function ReposPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8">
      <h1 className="text-lg font-semibold">Tracked repositories</h1>
      <p className="mb-5 mt-1 text-sm text-muted">
        Choose which repositories show up in your inbox. You can change this anytime.
      </p>
      <Suspense
        fallback={<div className="card h-96 animate-pulse" aria-label="Loading repositories" />}
      >
        <Picker />
      </Suspense>
    </div>
  );
}
