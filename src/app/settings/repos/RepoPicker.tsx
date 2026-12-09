"use client";

import { useMemo, useState, useTransition } from "react";
import type { RepoSummary } from "@/lib/github";
import { saveTrackedRepos } from "./actions";

export function RepoPicker({ repos, initial }: { repos: RepoSummary[]; initial: string[] }) {
  const [selected, setSelected] = useState(() => new Set(initial));
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? repos.filter((r) => r.fullName.toLowerCase().includes(q)) : repos;
  }, [repos, query]);

  const toggle = (name: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line p-3">
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Filter ${repos.length} repositories…`}
          className="flex-1 rounded-md border border-line bg-bg px-3 py-1.5 text-sm outline-none placeholder:text-muted focus:border-accent"
        />
        <span className="text-sm text-muted">{selected.size} selected</span>
        <button
          className="btn-primary"
          disabled={pending}
          onClick={() => startTransition(() => saveTrackedRepos([...selected]))}
        >
          {pending ? "Saving…" : "Save and go to inbox"}
        </button>
      </div>
      <ul className="max-h-[65vh] divide-y divide-line overflow-y-auto">
        {filtered.map((r) => (
          <li key={r.fullName}>
            <label className="flex cursor-pointer items-start gap-3 px-4 py-2.5 hover:bg-raised">
              <input
                type="checkbox"
                className="mt-1 accent-accent"
                checked={selected.has(r.fullName)}
                onChange={() => toggle(r.fullName)}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted">{r.owner}/</span>
                  <span className="font-medium">{r.name}</span>
                  {r.private && (
                    <span className="rounded border border-line px-1.5 text-[11px] text-muted">
                      private
                    </span>
                  )}
                </div>
                {r.description && (
                  <p className="mt-0.5 truncate text-xs text-muted">{r.description}</p>
                )}
              </div>
            </label>
          </li>
        ))}
        {filtered.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-muted">No repositories match.</li>
        )}
      </ul>
    </div>
  );
}
