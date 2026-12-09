export type CodeLine = {
  type: "add" | "del" | "ctx";
  text: string;
  oldNo: number | null;
  newNo: number | null;
};
export type DiffLine = { type: "hunk"; text: string } | CodeLine;

/** Parses a unified diff patch (as returned by GitHub's files API) into lines. */
export function parsePatch(patch: string): DiffLine[] {
  const out: DiffLine[] = [];
  let oldNo = 0;
  let newNo = 0;
  for (const raw of patch.split("\n")) {
    if (raw.startsWith("@@")) {
      const m = /@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw);
      if (m) {
        oldNo = Number(m[1]);
        newNo = Number(m[2]);
      }
      out.push({ type: "hunk", text: raw });
    } else if (raw.startsWith("+")) {
      out.push({ type: "add", text: raw.slice(1), oldNo: null, newNo: newNo++ });
    } else if (raw.startsWith("-")) {
      out.push({ type: "del", text: raw.slice(1), oldNo: oldNo++, newNo: null });
    } else if (raw.startsWith("\\")) {
      // "\ No newline at end of file"
      continue;
    } else {
      out.push({ type: "ctx", text: raw.slice(1), oldNo: oldNo++, newNo: newNo++ });
    }
  }
  return out;
}

export type SplitRow =
  | { type: "hunk"; text: string }
  | {
      type: "pair";
      left: CodeLine | null;
      right: CodeLine | null;
    };

/** Pairs deletions with additions so they line up side by side. */
export function toSplitRows(lines: DiffLine[]): SplitRow[] {
  const rows: SplitRow[] = [];
  let dels: CodeLine[] = [];
  let adds: CodeLine[] = [];
  const flush = () => {
    const n = Math.max(dels.length, adds.length);
    for (let i = 0; i < n; i++) rows.push({ type: "pair", left: dels[i] ?? null, right: adds[i] ?? null });
    dels = [];
    adds = [];
  };
  for (const l of lines) {
    if (l.type === "del") dels.push(l);
    else if (l.type === "add") adds.push(l);
    else {
      flush();
      if (l.type === "hunk") rows.push({ type: "hunk", text: l.text });
      else rows.push({ type: "pair", left: l, right: l });
    }
  }
  flush();
  return rows;
}
