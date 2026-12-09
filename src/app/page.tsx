import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/session";

async function Landing({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getAuth()) redirect("/inbox");
  const { error } = await searchParams;
  return (
    <div className="mx-auto mt-24 w-full max-w-md text-center">
      <div className="mx-auto mb-6 h-12 w-12 rounded-xl bg-accent" />
      <h1 className="text-2xl font-semibold tracking-tight">Your pull requests, in one inbox</h1>
      <p className="mt-3 text-sm text-muted">
        Sign in with GitHub, pick the repos you care about, and see every PR that needs your
        attention.
      </p>
      {error && (
        <p className="mt-6 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <a href="/api/auth/login" className="btn-primary mt-8">
        Sign in with GitHub
      </a>
    </div>
  );
}

export default function Home(props: PageProps<"/">) {
  return (
    <Suspense fallback={null}>
      <Landing searchParams={props.searchParams as Promise<{ error?: string }>} />
    </Suspense>
  );
}
