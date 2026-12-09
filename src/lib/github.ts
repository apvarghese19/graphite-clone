import "server-only";
import { Octokit } from "@octokit/rest";

export function octokitFor(token: string) {
  return new Octokit({ auth: token, userAgent: "pr-inbox-local" });
}

export type RepoSummary = {
  fullName: string;
  owner: string;
  name: string;
  private: boolean;
  description: string | null;
  pushedAt: string | null;
};

/** All repos the user owns, collaborates on, or can see through an org. */
export async function listUserRepos(token: string): Promise<RepoSummary[]> {
  const octokit = octokitFor(token);
  const repos = await octokit.paginate(octokit.repos.listForAuthenticatedUser, {
    affiliation: "owner,collaborator,organization_member",
    sort: "pushed",
    per_page: 100,
  });
  return repos
    .filter((r) => !r.archived)
    .map((r) => ({
      fullName: r.full_name,
      owner: r.owner.login,
      name: r.name,
      private: r.private,
      description: r.description,
      pushedAt: r.pushed_at ?? null,
    }));
}
