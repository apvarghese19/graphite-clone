import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/session";
import { getTrackedRepos } from "@/lib/tracked-repos";
import { getInbox, type InboxGroup, type InboxPR } from "@/lib/inbox";
import { timeAgo } from "@/lib/time";
import { ChecksDot, DecisionPill, DiffSize, Reviewers } from "@/components/pr-badges";
import { RefreshButton } from "./RefreshButton";

function PRRow({ pr, now }: { pr: InboxPR; now: number }) {
  return (
    <li>
      <a
        href={pr.url}
        target="_blank"
        rel="noreferrer"
        className="group grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-2.5 hover:bg-raised"
      >
        {pr.author ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`${pr.author.avatarUrl}${pr.author.avatarUrl.includes("?") ? "&" : "?"}s=48`}
            alt={pr.author.login}
            title={pr.author.login}
            className="h-6 w-6 rounded-full"
          />
        ) : (
          <span className="h-6 w-6 rounded-full bg-raised" />
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ChecksDot state={pr.checks} />
            <span className="truncate text-sm font-medium group-hover:text-white">{pr.title}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
            <span className="truncate">
              {pr.repo} #{pr.number}
            </span>
            {pr.author && <span>· {pr.author.login}</span>}
            {pr.comments > 0 && <span>· {pr.comments} comments</span>}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Reviewers reviewers={pr.reviewers} />
          <DiffSize additions={pr.additions} deletions={pr.deletions} />
          <DecisionPill pr={pr} />
          <span className="w-10 text-right text-xs tabular-nums text-muted">
            {timeAgo(pr.mergedAt ?? pr.updatedAt, now)}
          </span>
        </div>
      </a>
    </li>
  );
}

function Section({ group, now }: { group: InboxGroup; now: number }) {
  return (
    <details open={group.key !== "merged" || group.prs.length > 0} className="card group/section">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 select-none">
        <span className="text-muted transition-transform group-open/section:rotate-90">▸</span>
        <span className="text-sm font-semibold">{group.title}</span>
        <span className="rounded-full bg-raised px-2 text-xs tabular-nums text-muted">
          {group.prs.length}
        </span>
        <span className="ml-auto hidden text-xs text-muted sm:inline">{group.description}</span>
      </summary>
      {group.prs.length > 0 ? (
        <ul className="divide-y divide-line border-t border-line">
          {group.prs.map((pr) => (
            <PRRow key={pr.id} pr={pr} now={now} />
          ))}
        </ul>
      ) : (
        <p className="border-t border-line px-4 py-4 text-sm text-muted">Nothing here.</p>
      )}
    </details>
  );
}

async function Inbox() {
  const auth = await getAuth();
  if (!auth) redirect("/");
  const tracked = await getTrackedRepos(auth.user.login);
  const { groups, fetchedAt: now } = await getInbox(auth.token, tracked);

  return (
    <>
      <p className="mb-4 text-sm text-muted">
        {tracked.length === 0 ? (
          <>
            Showing PRs from all repositories.{" "}
            <Link href="/settings/repos" className="text-accent hover:underline">
              Pick repositories
            </Link>{" "}
            to narrow it down.
          </>
        ) : (
          <>Showing PRs from {tracked.length} tracked repositories.</>
        )}
      </p>
      <div className="flex flex-col gap-4">
        {groups.map((g) => (
          <Section key={g.key} group={g} now={now} />
        ))}
      </div>
    </>
  );
}

function InboxSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card h-28 animate-pulse" />
      ))}
    </div>
  );
}

export default function InboxPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold">Inbox</h1>
        <div className="flex gap-2">
          <RefreshButton />
          <Link href="/settings/repos" className="btn-secondary">
            Edit repositories
          </Link>
        </div>
      </div>
      <Suspense fallback={<InboxSkeleton />}>
        <Inbox />
      </Suspense>
    </div>
  );
}
