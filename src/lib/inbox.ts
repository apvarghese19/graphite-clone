import "server-only";
import { graphql } from "@octokit/graphql";

export type CheckState = "SUCCESS" | "FAILURE" | "ERROR" | "PENDING" | "EXPECTED" | null;
export type ReviewState = "APPROVED" | "CHANGES_REQUESTED" | "COMMENTED" | "DISMISSED" | "PENDING";

export type InboxPR = {
  id: string;
  number: number;
  title: string;
  url: string;
  repo: string;
  isDraft: boolean;
  state: "OPEN" | "CLOSED" | "MERGED";
  updatedAt: string;
  mergedAt: string | null;
  author: { login: string; avatarUrl: string } | null;
  additions: number;
  deletions: number;
  comments: number;
  reviewDecision: "APPROVED" | "CHANGES_REQUESTED" | "REVIEW_REQUIRED" | null;
  checks: CheckState;
  reviewers: { login: string; avatarUrl: string | null; state: ReviewState | "REQUESTED" }[];
};

export type InboxGroupKey = "needsReview" | "approved" | "waiting" | "drafts" | "merged";

export type InboxGroup = { key: InboxGroupKey; title: string; description: string; prs: InboxPR[] };

const PR_FIELDS = /* GraphQL */ `
  fragment InboxPR on PullRequest {
    id
    number
    title
    url
    isDraft
    state
    updatedAt
    mergedAt
    additions
    deletions
    reviewDecision
    repository { nameWithOwner }
    author { login avatarUrl }
    comments { totalCount }
    commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
    reviewRequests(first: 10) {
      nodes {
        requestedReviewer {
          ... on User { login avatarUrl }
          ... on Team { slug }
        }
      }
    }
    latestReviews(first: 10) { nodes { state author { login avatarUrl } } }
  }
`;

const QUERY = /* GraphQL */ `
  query Inbox($needsReview: String!, $authored: String!, $merged: String!) {
    needsReview: search(query: $needsReview, type: ISSUE, first: 50) {
      nodes { ...InboxPR }
    }
    authored: search(query: $authored, type: ISSUE, first: 50) {
      nodes { ...InboxPR }
    }
    merged: search(query: $merged, type: ISSUE, first: 20) {
      nodes { ...InboxPR }
    }
  }
  ${PR_FIELDS}
`;

type RawPR = {
  id: string;
  number: number;
  title: string;
  url: string;
  isDraft: boolean;
  state: InboxPR["state"];
  updatedAt: string;
  mergedAt: string | null;
  additions: number;
  deletions: number;
  reviewDecision: InboxPR["reviewDecision"];
  repository: { nameWithOwner: string };
  author: { login: string; avatarUrl: string } | null;
  comments: { totalCount: number };
  commits: { nodes: { commit: { statusCheckRollup: { state: CheckState } | null } }[] };
  reviewRequests: {
    nodes: { requestedReviewer: { login?: string; avatarUrl?: string; slug?: string } | null }[];
  };
  latestReviews: { nodes: { state: ReviewState; author: { login: string; avatarUrl: string } | null }[] };
};

type RawResult = Record<"needsReview" | "authored" | "merged", { nodes: (RawPR | Record<string, never>)[] }>;

function normalize(pr: RawPR): InboxPR {
  const reviewers = new Map<string, InboxPR["reviewers"][number]>();
  for (const r of pr.latestReviews.nodes) {
    if (r.author) reviewers.set(r.author.login, { ...r.author, state: r.state });
  }
  for (const { requestedReviewer: rr } of pr.reviewRequests.nodes) {
    if (!rr) continue;
    const login = rr.login ?? (rr.slug ? `@${rr.slug}` : null);
    if (login) reviewers.set(login, { login, avatarUrl: rr.avatarUrl ?? null, state: "REQUESTED" });
  }
  return {
    id: pr.id,
    number: pr.number,
    title: pr.title,
    url: pr.url,
    repo: pr.repository.nameWithOwner,
    isDraft: pr.isDraft,
    state: pr.state,
    updatedAt: pr.updatedAt,
    mergedAt: pr.mergedAt,
    author: pr.author,
    additions: pr.additions,
    deletions: pr.deletions,
    comments: pr.comments.totalCount,
    reviewDecision: pr.reviewDecision,
    checks: pr.commits.nodes[0]?.commit.statusCheckRollup?.state ?? null,
    reviewers: [...reviewers.values()],
  };
}

/**
 * Fetches the user's PRs and sorts them into inbox groups.
 * If `trackedRepos` is non-empty, only PRs in those repos are shown.
 */
export async function getInbox(
  token: string,
  trackedRepos: string[],
): Promise<{ groups: InboxGroup[]; fetchedAt: number }> {
  const gql = graphql.defaults({ headers: { authorization: `token ${token}` } });
  const base = "is:pr archived:false sort:updated-desc";
  const data = await gql<RawResult>(QUERY, {
    needsReview: `${base} is:open review-requested:@me`,
    authored: `${base} is:open author:@me`,
    merged: `${base} is:merged author:@me`,
  });

  const tracked = new Set(trackedRepos.map((r) => r.toLowerCase()));
  const list = (key: keyof RawResult) =>
    data[key].nodes
      .filter((n): n is RawPR => "id" in n)
      .map(normalize)
      .filter((pr) => tracked.size === 0 || tracked.has(pr.repo.toLowerCase()));

  const authored = list("authored");
  const groups: InboxGroup[] = [
    {
      key: "needsReview",
      title: "Needs your review",
      description: "Someone asked you, or a team you are on, to review",
      prs: list("needsReview"),
    },
    {
      key: "approved",
      title: "Approved",
      description: "Your PRs that are approved and ready to merge",
      prs: authored.filter((p) => !p.isDraft && p.reviewDecision === "APPROVED"),
    },
    {
      key: "waiting",
      title: "Waiting on others",
      description: "Your open PRs waiting for review or changes",
      prs: authored.filter((p) => !p.isDraft && p.reviewDecision !== "APPROVED"),
    },
    {
      key: "drafts",
      title: "Drafts",
      description: "Your draft PRs",
      prs: authored.filter((p) => p.isDraft),
    },
    {
      key: "merged",
      title: "Merged",
      description: "Your recently merged PRs",
      prs: list("merged"),
    },
  ];
  return { groups, fetchedAt: Date.now() };
}
