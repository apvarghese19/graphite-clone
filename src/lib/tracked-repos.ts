import "server-only";
import { promises as fs } from "fs";
import path from "path";

// Stored locally per GitHub login so switching accounts keeps separate lists.
const FILE = path.join(process.cwd(), "data", "tracked-repos.json");

type Store = Record<string, string[]>;

async function readStore(): Promise<Store> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as Store;
  } catch {
    return {};
  }
}

export async function getTrackedRepos(login: string): Promise<string[]> {
  return (await readStore())[login] ?? [];
}

export async function setTrackedRepos(login: string, repos: string[]) {
  const store = await readStore();
  store[login] = [...new Set(repos)].sort((a, b) => a.localeCompare(b));
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(store, null, 2) + "\n");
}
