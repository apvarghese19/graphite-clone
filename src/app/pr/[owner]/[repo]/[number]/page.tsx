import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getAuth } from "@/lib/session";
import { getPR, getPRFiles, type PRDetail, type PRFile } from "@/lib/pr";
import { timeAgo } from "@/lib/time";
import { DiffFile, fileAnchor } from "@/components/DiffFile";
import { ChecksDot, DiffSize, Reviewers } from "@/components/pr-badges";

type Params = { owner: string; repo: string; number: string };
type Search = { tab?: string; view?: string };

const reviewLabel: Record<string, string> = {
  APPROVED: "approved these changes",
  CHANGES_REQUESTED: "requested changes",
  COMMENTED: "reviewed",
  DISMISSED: "review was dismissed",
  PENDING: "started a review",
};

function StatePill({ pr }: { pr: PRDetail }) {
  const [label, cls] =
    pr.state === "MERGED"
      ? ["Merged", "bg-accent/20 text-accent"]
      : pr.state === "CLOSED"
        ? ["Closed", "bg-danger/20 text-danger"]
        : pr.isDraft
          ? ["Draft", "bg-raised text-muted"]
          : ["Open", "bg-success/20 text-success"];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}

function Avatar({ src, alt, size = 24 }: { src?: string | null; alt: string; size?: number }) {
  if (!src) return <span className="inline-block rounded-full bg-raised" style={{ width: size, height: size }} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${src}${src.includes("?") ? "&" : "?"}s=${size * 2}`}
      alt={alt}
      className="rounded-full"
      style={{ width: size, height: size }}
    />
  );
}

function Sidebar({ pr }: { pr: PRDetail }) {
  const decision =
    pr.reviewDecision === "APPROVED"
      ? ["Approved", "text-success"]
      : pr.reviewDecision === "CHANGES_REQUESTED"
        ? ["Changes requested", "text-danger"]
        : pr.reviewDecision === "REVIEW_REQUIRED"
          ? ["Review required", "text-warn"]
          : ["No review rule", "text-muted"];
  return (
    <aside className="flex flex-col gap-4">
      <div className="card p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Reviewers</h3>
        <p className={`mb-3 text-sm ${decision[1]}`}>{decision[0]}</p>
        {pr.reviewers.length === 0 ? (
          <p className="text-sm text-muted">No reviewers</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {pr.reviewers.map((r) => (
              <li key={r.login} className="flex items-center gap-2 text-sm">
                <Avatar src={r.avatarUrl} alt={r.login} size={20} />
                <span className="truncate">{r.login}</span>
                <span className="ml-auto text-xs text-muted">
                  {r.state === "REQUESTED" ? "pending" : r.state.toLowerCase().replace("_", " ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="card p-4">
        <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
          Checks <ChecksDot state={pr.checksState} />
        </h3>
        {pr.checks.length === 0 ? (
          <p className="text-sm text-muted">No checks</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {pr.checks.map((c, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    c.state === "SUCCESS"
                      ? "bg-success"
                      : c.state === "FAILURE"
                        ? "bg-danger"
                        : c.state === "PENDING"
                          ? "bg-warn"
                          : "bg-muted"
                  }`}
                />
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noreferrer" className="truncate hover:underline">
                    {c.name}
                  </a>
                ) : (
                  <span className="truncate">{c.name}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {pr.state === "OPEN" && (
          <p className={`mt-3 text-xs ${pr.mergeable === "CONFLICTING" ? "text-danger" : "text-muted"}`}>
            {pr.mergeable === "CONFLICTING"
              ? "Has merge conflicts"
              : pr.mergeable === "MERGEABLE"
                ? "No merge conflicts"
                : "Checking mergeability…"}
          </p>
        )}
      </div>
      {pr.labels.length > 0 && (
        <div className="card p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Labels</h3>
          <div className="flex flex-wrap gap-1.5">
            {pr.labels.map((l) => (
              <span
                key={l.name}
                className="rounded-full border px-2 py-0.5 text-xs"
                style={{ borderColor: `#${l.color}80`, color: `#${l.color}` }}
              >
                {l.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}

function Overview({ pr, now }: { pr: PRDetail; now: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
      <div className="flex flex-col gap-4">
        <article className="card">
          <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm">
            <Avatar src={pr.author?.avatarUrl} alt={pr.author?.login ?? "ghost"} size={20} />
            <span className="font-medium">{pr.author?.login ?? "ghost"}</span>
            <span className="text-muted">opened {timeAgo(pr.createdAt, now)} ago</span>
          </div>
          {pr.bodyHTML ? (
            <div className="markdown px-4 py-3" dangerouslySetInnerHTML={{ __html: pr.bodyHTML }} />
          ) : (
            <p className="px-4 py-3 text-sm italic text-muted">No description provided.</p>
          )}
        </article>
        {pr.timeline.map((t) => (
          <article key={t.id} className="card">
            <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-sm">
              <Avatar src={t.author?.avatarUrl} alt={t.author?.login ?? "ghost"} size={20} />
              <span className="font-medium">{t.author?.login ?? "ghost"}</span>
              <span
                className={
                  t.kind === "review" && t.state === "APPROVED"
                    ? "text-success"
                    : t.kind === "review" && t.state === "CHANGES_REQUESTED"
                      ? "text-danger"
                      : "text-muted"
                }
              >
                {t.kind === "review" ? reviewLabel[t.state] : "commented"}
              </span>
              <a href={t.url} target="_blank" rel="noreferrer" className="ml-auto text-xs text-muted hover:underline">
                {timeAgo(t.createdAt, now)} ago
              </a>
            </div>
            {t.bodyHTML && <div className="markdown px-4 py-3" dangerouslySetInnerHTML={{ __html: t.bodyHTML }} />}
            {t.kind === "review" && t.inlineComments > 0 && (
              <p className="px-4 pb-3 text-xs text-muted">
                {t.inlineComments} inline comment{t.inlineComments === 1 ? "" : "s"} (view on GitHub)
              </p>
            )}
          </article>
        ))}
      </div>
      <Sidebar pr={pr} />
    </div>
  );
}

function FileTree({ files }: { files: PRFile[] }) {
  return (
    <nav className="card sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto p-2">
      <p className="px-2 pb-2 pt-1 text-xs font-semibold uppercase tracking-wide text-muted">
        {files.length} files
      </p>
      <ul>
        {files.map((f) => {
          const parts = f.filename.split("/");
          const name = parts.pop();
          return (
            <li key={f.filename}>
              <a
                href={`#${fileAnchor(f.filename)}`}
                className="flex items-center gap-2 rounded px-2 py-1 text-xs hover:bg-raised"
                title={f.filename}
              >
                <span className="min-w-0 flex-1 truncate">
                  {parts.length > 0 && <span className="text-muted">{parts.join("/")}/</span>}
                  {name}
                </span>
                <span className="shrink-0 font-mono text-[10px]">
                  <span className="text-success">+{f.additions}</span>{" "}
                  <span className="text-danger">-{f.deletions}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

async function Files({ token, p, view }: { token: string; p: Params; view: "unified" | "split" }) {
  const files = await getPRFiles(token, p.owner, p.repo, Number(p.number));
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
      <div className="hidden lg:block">
        <FileTree files={files} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        {files.map((f) => (
          <DiffFile key={f.filename} file={f} view={view} />
        ))}
      </div>
    </div>
  );
}

async function PRView({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Search> }) {
  const [p, sp, auth] = await Promise.all([params, searchParams, getAuth()]);
  if (!auth) redirect("/");
  const number = Number(p.number);
  if (!Number.isInteger(number)) notFound();
  const pr = await getPR(auth.token, p.owner, p.repo, number);
  if (!pr) notFound();
  const now = Date.parse(pr.mergedAt ?? new Date().toISOString());
  const tab = sp.tab === "files" ? "files" : "overview";
  const view = sp.view === "split" ? "split" : "unified";
  const base = `/pr/${p.owner}/${p.repo}/${p.number}`;

  const tabCls = (active: boolean) =>
    `border-b-2 px-1 pb-2 text-sm ${active ? "border-accent text-fg" : "border-transparent text-muted hover:text-fg"}`;

  return (
    <>
      <div className="mb-5">
        <div className="mb-2 flex items-center gap-2 text-sm text-muted">
          <Link href="/inbox" className="hover:text-fg">
            Inbox
          </Link>
          <span>/</span>
          <span>
            {pr.repo} #{pr.number}
          </span>
        </div>
        <div className="flex items-start gap-3">
          <h1 className="flex-1 text-xl font-semibold tracking-tight">{pr.title}</h1>
          <a href={pr.url} target="_blank" rel="noreferrer" className="btn-secondary shrink-0">
            Open on GitHub
          </a>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
          <StatePill pr={pr} />
          <span>
            <span className="text-fg">{pr.author?.login ?? "ghost"}</span> wants to merge {pr.commits} commit
            {pr.commits === 1 ? "" : "s"} into <code className="rounded bg-raised px-1.5 text-xs text-fg">{pr.baseRef}</code>{" "}
            from <code className="rounded bg-raised px-1.5 text-xs text-fg">{pr.headRef}</code>
          </span>
          <DiffSize additions={pr.additions} deletions={pr.deletions} />
          <Reviewers reviewers={pr.reviewers} />
        </div>
      </div>
      <div className="mb-5 flex items-center gap-5 border-b border-line">
        <Link href={base} className={tabCls(tab === "overview")}>
          Overview
        </Link>
        <Link href={`${base}?tab=files&view=${view}`} className={tabCls(tab === "files")}>
          Files changed <span className="ml-1 rounded-full bg-raised px-1.5 text-xs">{pr.changedFiles}</span>
        </Link>
        {tab === "files" && (
          <div className="mb-2 ml-auto flex overflow-hidden rounded-md border border-line text-xs">
            {(["unified", "split"] as const).map((v) => (
              <Link
                key={v}
                href={`${base}?tab=files&view=${v}`}
                className={`px-2.5 py-1 capitalize ${view === v ? "bg-raised text-fg" : "text-muted hover:text-fg"}`}
              >
                {v}
              </Link>
            ))}
          </div>
        )}
      </div>
      {tab === "overview" ? (
        <Overview pr={pr} now={now} />
      ) : (
        <Suspense fallback={<div className="card h-96 animate-pulse" />}>
          <Files token={auth.token} p={p} view={view} />
        </Suspense>
      )}
    </>
  );
}

export default function PRPage(props: PageProps<"/pr/[owner]/[repo]/[number]">) {
  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-6">
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <div className="h-8 w-2/3 animate-pulse rounded bg-raised" />
            <div className="card h-64 animate-pulse" />
          </div>
        }
      >
        <PRView params={props.params} searchParams={props.searchParams as Promise<Search>} />
      </Suspense>
    </div>
  );
}
