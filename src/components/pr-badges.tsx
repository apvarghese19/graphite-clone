import type { CheckState, InboxPR } from "@/lib/inbox";

export function ChecksDot({ state }: { state: CheckState }) {
  const map: Record<string, { color: string; label: string }> = {
    SUCCESS: { color: "bg-success", label: "Checks passed" },
    FAILURE: { color: "bg-danger", label: "Checks failed" },
    ERROR: { color: "bg-danger", label: "Checks errored" },
    PENDING: { color: "bg-warn animate-pulse", label: "Checks running" },
    EXPECTED: { color: "bg-warn", label: "Checks expected" },
  };
  const s = state ? map[state] : null;
  if (!s) return <span className="h-2 w-2 rounded-full border border-line" title="No checks" />;
  return <span className={`h-2 w-2 rounded-full ${s.color}`} title={s.label} />;
}

const ringFor: Record<string, string> = {
  APPROVED: "ring-success",
  CHANGES_REQUESTED: "ring-danger",
  COMMENTED: "ring-muted",
  REQUESTED: "ring-line",
  DISMISSED: "ring-line",
  PENDING: "ring-line",
};

const labelFor: Record<string, string> = {
  APPROVED: "approved",
  CHANGES_REQUESTED: "requested changes",
  COMMENTED: "commented",
  REQUESTED: "review requested",
  DISMISSED: "review dismissed",
  PENDING: "review pending",
};

export function Reviewers({ reviewers }: { reviewers: InboxPR["reviewers"] }) {
  if (reviewers.length === 0) return null;
  return (
    <div className="flex -space-x-1.5">
      {reviewers.slice(0, 4).map((r) =>
        r.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={r.login}
            src={`${r.avatarUrl}${r.avatarUrl.includes("?") ? "&" : "?"}s=40`}
            alt={r.login}
            title={`${r.login}: ${labelFor[r.state]}`}
            className={`h-5 w-5 rounded-full ring-2 ${ringFor[r.state]}`}
          />
        ) : (
          <span
            key={r.login}
            title={`${r.login}: ${labelFor[r.state]}`}
            className={`flex h-5 w-5 items-center justify-center rounded-full bg-raised text-[9px] text-muted ring-2 ${ringFor[r.state]}`}
          >
            {r.login.replace("@", "").slice(0, 2).toUpperCase()}
          </span>
        ),
      )}
      {reviewers.length > 4 && (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-raised text-[9px] text-muted ring-2 ring-line">
          +{reviewers.length - 4}
        </span>
      )}
    </div>
  );
}

export function DiffSize({ additions, deletions }: { additions: number; deletions: number }) {
  return (
    <span className="font-mono text-xs tabular-nums">
      <span className="text-success">+{additions}</span>{" "}
      <span className="text-danger">-{deletions}</span>
    </span>
  );
}

export function DecisionPill({ pr }: { pr: InboxPR }) {
  if (pr.state === "MERGED") return <Pill className="text-accent border-accent/40">Merged</Pill>;
  if (pr.isDraft) return <Pill className="text-muted border-line">Draft</Pill>;
  if (pr.reviewDecision === "APPROVED")
    return <Pill className="text-success border-success/40">Approved</Pill>;
  if (pr.reviewDecision === "CHANGES_REQUESTED")
    return <Pill className="text-danger border-danger/40">Changes requested</Pill>;
  return <Pill className="text-warn border-warn/40">Review needed</Pill>;
}

function Pill({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] ${className}`}>
      {children}
    </span>
  );
}
