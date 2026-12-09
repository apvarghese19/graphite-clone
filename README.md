# PR Inbox

A personal, locally hosted pull request inbox and review UI for GitHub, in the style of
modern code review tools. Built with Next.js, TypeScript and Tailwind.

## Status

- [x] Step 1: GitHub sign-in and a repo picker
- [x] Step 2: PR inbox grouped into Needs your review, Approved, Waiting on others, Drafts, Merged
- [x] Step 3: PR detail view with a read-only diff
- [ ] Step 4: Polish, caching and keyboard shortcuts

## Setup (one time)

You need Node.js 20 or newer (`node -v`). On a Mac, `brew install node` works.

### 1. Register a GitHub OAuth App

1. Open https://github.com/settings/developers and click **New OAuth App**.
2. Fill in:
   - **Application name:** PR Inbox (local)
   - **Homepage URL:** `http://localhost:3000`
   - **Authorization callback URL:** `http://localhost:3000/api/auth/callback`
3. Click **Register application**, then **Generate a new client secret**.

### 2. Configure the app

```bash
git clone https://github.com/apvarghese19/graphite-clone.git
cd graphite-clone
npm install
cp .env.local.example .env.local
```

Edit `.env.local`:

```
GITHUB_CLIENT_ID=<client id from the OAuth app>
GITHUB_CLIENT_SECRET=<client secret>
SESSION_SECRET=<output of: openssl rand -hex 32>
```

## Run

```bash
npm run dev
```

Open http://localhost:3000, click **Sign in with GitHub**, and choose the repositories to track.

For a faster, production-style run: `npm run build && npm start`.

## How it works

- **Sign-in:** standard GitHub OAuth web flow. The access token is kept in an encrypted,
  httpOnly cookie (iron-session) and never leaves your machine except to call GitHub.
- **Tracked repos:** saved locally to `data/tracked-repos.json`, keyed by GitHub login.
  This folder is gitignored.
- **Scopes requested:** `repo` (read private repos and PRs), `read:org`, `read:user`.

## Project layout

```
src/app/page.tsx                 Landing and sign-in
src/app/api/auth/*               OAuth login, callback, logout
src/app/settings/repos/          Repo picker
src/app/inbox/                   Grouped PR inbox
src/lib/inbox.ts                 GraphQL search queries and grouping
src/app/pr/[owner]/[repo]/[number]/  PR detail: overview, checks, reviewers, timeline, diff
src/components/DiffFile.tsx      Unified and split diff rendering
src/lib/pr.ts                    PR detail and files queries
src/lib/diff.ts                  Patch parsing
src/lib/highlight.ts             Syntax highlighting (Shiki)
src/lib/session.ts               Encrypted cookie session
src/lib/github.ts                GitHub API helpers
src/lib/tracked-repos.ts         Local JSON storage for tracked repos
```
