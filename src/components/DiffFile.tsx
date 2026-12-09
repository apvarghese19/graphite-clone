import { parsePatch, toSplitRows, type CodeLine } from "@/lib/diff";
import { highlightLines, type Token } from "@/lib/highlight";
import type { PRFile } from "@/lib/pr";

const statusStyle: Record<string, string> = {
  added: "text-success",
  removed: "text-danger",
  renamed: "text-accent",
  modified: "text-warn",
};

export function fileAnchor(filename: string) {
  return "file-" + filename.replace(/[^a-zA-Z0-9]+/g, "-");
}

function Code({ tokens }: { tokens: Token[] }) {
  return (
    <>
      {tokens.map((t, i) => (
        <span key={i} style={t.color ? { color: t.color } : undefined}>
          {t.content}
        </span>
      ))}
    </>
  );
}

const rowBg = { add: "bg-success/10", del: "bg-danger/10", ctx: "" } as const;
const gutterBg = { add: "bg-success/20", del: "bg-danger/20", ctx: "" } as const;
const sign = { add: "+", del: "-", ctx: " " } as const;

export async function DiffFile({ file, view }: { file: PRFile; view: "unified" | "split" }) {
  const lines = file.patch ? parsePatch(file.patch) : [];
  const codeLines = lines.filter((l): l is CodeLine => l.type !== "hunk");
  const highlighted = await highlightLines(
    codeLines.map((l) => l.text),
    file.filename,
  );
  const tokensFor = new Map<CodeLine, Token[]>(codeLines.map((l, i) => [l, highlighted[i]]));

  return (
    <section id={fileAnchor(file.filename)} className="card scroll-mt-20 overflow-hidden">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-panel px-4 py-2">
        <span className={`text-xs font-medium uppercase ${statusStyle[file.status] ?? "text-muted"}`}>
          {file.status}
        </span>
        <span className="truncate font-mono text-sm">
          {file.previousFilename && file.previousFilename !== file.filename && (
            <span className="text-muted">{file.previousFilename} → </span>
          )}
          {file.filename}
        </span>
        <span className="ml-auto font-mono text-xs">
          <span className="text-success">+{file.additions}</span>{" "}
          <span className="text-danger">-{file.deletions}</span>
        </span>
      </header>
      {!file.patch ? (
        <p className="px-4 py-6 text-sm text-muted">
          {file.status === "renamed" && file.additions + file.deletions === 0
            ? "File renamed without changes."
            : "Diff not shown (binary file or too large)."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-mono text-[12.5px] leading-5">
            <tbody>
              {view === "unified"
                ? lines.map((l, i) =>
                    l.type === "hunk" ? (
                      <HunkRow key={i} text={l.text} cols={3} />
                    ) : (
                      <tr key={i} className={rowBg[l.type]}>
                        <Gutter n={l.oldNo} type={l.type} />
                        <Gutter n={l.newNo} type={l.type} />
                        <td className="whitespace-pre pr-4 pl-2">
                          <span className="mr-2 select-none text-muted">{sign[l.type]}</span>
                          <Code tokens={tokensFor.get(l)!} />
                        </td>
                      </tr>
                    ),
                  )
                : toSplitRows(lines).map((r, i) =>
                    r.type === "hunk" ? (
                      <HunkRow key={i} text={r.text} cols={4} />
                    ) : (
                      <tr key={i}>
                        <Side line={r.left} side="old" tokens={r.left ? tokensFor.get(r.left)! : []} />
                        <Side line={r.right} side="new" tokens={r.right ? tokensFor.get(r.right)! : []} />
                      </tr>
                    ),
                  )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function HunkRow({ text, cols }: { text: string; cols: number }) {
  return (
    <tr className="bg-accent/10 text-muted">
      <td colSpan={cols} className="px-4 py-1 whitespace-pre">
        {text}
      </td>
    </tr>
  );
}

function Gutter({ n, type }: { n: number | null; type: "add" | "del" | "ctx" }) {
  return (
    <td
      className={`w-12 min-w-12 select-none border-r border-line px-2 text-right text-muted/70 tabular-nums ${gutterBg[type]}`}
    >
      {n ?? ""}
    </td>
  );
}

function Side({ line, side, tokens }: { line: CodeLine | null; side: "old" | "new"; tokens: Token[] }) {
  if (!line) {
    return (
      <>
        <td className="w-12 min-w-12 border-r border-line bg-raised/40" />
        <td className={`w-1/2 bg-raised/40 ${side === "old" ? "border-r border-line" : ""}`} />
      </>
    );
  }
  const n = side === "old" ? line.oldNo : line.newNo;
  return (
    <>
      <Gutter n={n} type={line.type} />
      <td
        className={`w-1/2 whitespace-pre pr-4 pl-2 ${rowBg[line.type]} ${side === "old" ? "border-r border-line" : ""}`}
      >
        <Code tokens={tokens} />
      </td>
    </>
  );
}
