import Link from "next/link";
import { Suspense } from "react";
import { getAuth } from "@/lib/session";

async function Account() {
  const auth = await getAuth();
  if (!auth) {
    return (
      <a href="/api/auth/login" className="btn-primary">
        Sign in with GitHub
      </a>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <Link href="/settings/repos" className="nav-link">
        Repos
      </Link>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={auth.user.avatarUrl} alt="" className="h-7 w-7 rounded-full border border-line" />
      <span className="text-sm text-muted">{auth.user.login}</span>
      <form action="/api/auth/logout" method="post">
        <button className="nav-link" type="submit">
          Sign out
        </button>
      </form>
    </div>
  );
}

export function Header() {
  return (
    <header className="flex h-14 items-center justify-between border-b border-line bg-panel px-5">
      <div className="flex items-center gap-6">
        <Link href="/inbox" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="inline-block h-5 w-5 rounded bg-accent" />
          PR Inbox
        </Link>
        <nav className="flex gap-4">
          <Link href="/inbox" className="nav-link">
            Inbox
          </Link>
        </nav>
      </div>
      <Suspense fallback={<div className="h-7 w-32 animate-pulse rounded bg-line" />}>
        <Account />
      </Suspense>
    </header>
  );
}
