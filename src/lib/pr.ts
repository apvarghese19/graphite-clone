import "server-only";
import { graphql } from "@octokit/graphql";
import { octokitFor } from "./github";
import type { CheckState, ReviewState } from "./inbox";

export type CheckRun = {
  name: string;
  state: "SUCCESS" | "FAILURE" | "PENDING" | "NEUTRAL" | "SKIPPED";
  url: string | null;
};

export type TimelineItem =
  | { kind: "comment"; id: string; author: Actor; createdAt: string; bodyHTML: string; url: string }
  | {
      kind: "review";
      id: string;
      author: Actor;
      createdAt: string;
      bodyHTML: string;
      state: ReviewState;
      inlineComments: number;
      url: string;
    };

type Actor = { login: string; avatarUrl: string } | null;

export type PRDetail = {
  number: number;
  title: string;
  url: string;
  repo: string;
  state: "OPEN" | "CLOSED" | "MERGED";
  isDraft: boolean;
  bodyHTML: string;
  author: Actor;
  createdAt: string;
  mergedAt: string | null;
  baseRef: string;
  headRef: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  commits: number;
  mergeable: "MERGEABLE" | "CONFLICTING" | "UNKNOWN";
  reviewDecision: "APPROVED" | "CHANGES_REQUESTED" | "REVIEW_REQUIRED" | null;
  checksState: CheckState;
  checks: CheckRun[];
  reviewers: { login: string; avatarUrl: string | null; state: ReviewState | "REQUESTED" }[];
  labels: { name: string; color: string }[];
  timeline: TimelineItem[];
};

export type PRFile = {
  filename: string;
  previousFilename?: string;
  status: "added" | "removed" | "modified" | "renamed" | "copied" | "changed" | "unchanged";
  additions: number;
  deletions: number;
  patch?: string;
};

const QUERY = /* GraphQL */ `
  query PR($owner: String!, $name: String!, $number: Int!) {
    repository(owner: $owner, name: $name) {
      pullRequest(number: $number) {
        number
        title
        url
        state
        isDraft
        bodyHTML
        createdAt
        mergedAt
        baseRefName
        headRefName
        additions
        deletions
        changedFiles
        mergeable
        reviewDecision
        repository { nameWithOwner }
        author { login avatarUrl }
        commits(last: 1) {
          totalCount
          nodes {
            commit {
              statusCheckRollup {
                state
                contexts(first: 50) {
                  nodes {
                    __typename
                    ... on CheckRun { name status conclusion detailsUrl }
                    ... on StatusContext { context state targetUrl }
                  }
                }
              }
            }
          }
        }
        labels(first: 20) { nodes { name color } }
        reviewRequests(first: 20) {
          nodes {
            requestedReviewer {
              ... on User { login avatarUrl }
              ... on Team { slug }
            }
          }
        }
        latestReviews(first: 20) { nodes { state author { login avatarUrl } } }
        comments(first: 100) {
          nodes { id url createdAt bodyHTML author { login avatarUrl } }
        }
        reviews(first: 100) {
          nodes {
            id url state bodyHTML
            createdAt: submittedAt
            author { login avatarUrl }
            comments { totalCount }
          }
        }
      }
    }
  }
`;

/* eslint-disable @typescript-eslint/no-explicit-any */
function checkFromContext(c: any): CheckRun {
  if (c.__typename === "StatusContext") {
    const map: Record<string, CheckRun["state"]> = {
      SUCCESS: "SUCCESS",
      FAILURE: "FAILURE",
      ERROR: "FAILURE",
      PENDING: "PENDING",
      EXPECTED: "PENDING",
    };
    return { name: c.context, state: map[c.state] ?? "PENDING", url: c.targetUrl };
  }
  let state: CheckRun["state"] = "PENDING";
  if (c.status === "COMPLETED") {
    if (c.conclusion === "SUCCESS") state = "SUCCESS";
    else if (c.conclusion === "NEUTRAL") state = "NEUTRAL";
    else if (c.conclusion === "SKIPPED") state = "SKIPPED";
    else state = "FAILURE";
  }
  return { name: c.name, state, url: c.detailsUrl };
}

export async function getPR(token: string, owner: string, name: string, number: number) {
  const gql = graphql.defaults({ headers: { authorization: `token ${token}` } });
  const data = await gql<any>(QUERY, { owner, name, number });
  const pr = data.repository?.pullRequest;
  if (!pr) return null;

  const rollup = pr.commits.nodes[0]?.commit.statusCheckRollup;
  const reviewers = new Map<string, PRDetail["reviewers"][number]>();
  for (const r of pr.latestReviews.nodes) {
    if (r.author) reviewers.set(r.author.login, { ...r.author, state: r.state });
  }
  for (const { requestedReviewer: rr } of pr.reviewRequests.nodes) {
    if (!rr) continue;
    const login = rr.login ?? (rr.slug ? `@${rr.slug}` : null);
    if (login) reviewers.set(login, { login, avatarUrl: rr.avatarUrl ?? null, state: "REQUESTED" });
  }

  const timeline: TimelineItem[] = [
    ...pr.comments.nodes.map((c: any) => ({ kind: "comment" as const, ...c })),
    ...pr.reviews.nodes
      // Skip empty "commented" reviews that only wrap inline comments with no summary.
      .filter((r: any) => r.createdAt && (r.bodyHTML || r.state !== "COMMENTED" || r.comments.totalCount))
      .map((r: any) => ({
        kind: "review" as const,
        id: r.id,
        url: r.url,
        state: r.state,
        bodyHTML: r.bodyHTML,
        createdAt: r.createdAt,
        author: r.author,
        inlineComments: r.comments.totalCount,
      })),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const detail: PRDetail = {
    number: pr.number,
    title: pr.title,
    url: pr.url,
    repo: pr.repository.nameWithOwner,
    state: pr.state,
    isDraft: pr.isDraft,
    bodyHTML: pr.bodyHTML,
    author: pr.author,
    createdAt: pr.createdAt,
    mergedAt: pr.mergedAt,
    baseRef: pr.baseRefName,
    headRef: pr.headRefName,
    additions: pr.additions,
    deletions: pr.deletions,
    changedFiles: pr.changedFiles,
    commits: pr.commits.totalCount,
    mergeable: pr.mergeable,
    reviewDecision: pr.reviewDecision,
    checksState: rollup?.state ?? null,
    checks: (rollup?.contexts.nodes ?? []).map(checkFromContext),
    reviewers: [...reviewers.values()],
    labels: pr.labels.nodes,
    timeline,
  };
  return detail;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function getPRFiles(token: string, owner: string, repo: string, number: number) {
  const octokit = octokitFor(token);
  const files = await octokit.paginate(octokit.pulls.listFiles, {
    owner,
    repo,
    pull_number: number,
    per_page: 100,
  });
  return files.map(
    (f): PRFile => ({
      filename: f.filename,
      previousFilename: f.previous_filename,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      patch: f.patch,
    }),
  );
}
