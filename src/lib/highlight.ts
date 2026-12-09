import "server-only";
import { createHighlighter, type BundledLanguage, type Highlighter } from "shiki";

const LANGS: Record<string, BundledLanguage> = {
  ts: "typescript", tsx: "tsx", js: "javascript", jsx: "jsx", mjs: "javascript", cjs: "javascript",
  json: "json", md: "markdown", mdx: "mdx", css: "css", scss: "scss", html: "html",
  py: "python", rb: "ruby", go: "go", rs: "rust", java: "java", kt: "kotlin", swift: "swift",
  c: "c", h: "c", cpp: "cpp", hpp: "cpp", cs: "csharp", php: "php", sh: "bash", bash: "bash",
  zsh: "bash", yml: "yaml", yaml: "yaml", toml: "toml", sql: "sql", graphql: "graphql",
  gql: "graphql", vue: "vue", svelte: "svelte", dockerfile: "docker", tf: "hcl", xml: "xml",
};

export function langFor(filename: string): BundledLanguage | null {
  const base = filename.split("/").pop()!.toLowerCase();
  if (base === "dockerfile") return "docker";
  return LANGS[base.split(".").pop() ?? ""] ?? null;
}

let highlighter: Promise<Highlighter> | null = null;
function getHighlighter() {
  highlighter ??= createHighlighter({ themes: ["github-dark-default"], langs: [] });
  return highlighter;
}

export type Token = { content: string; color?: string };

/**
 * Highlights each line. Lines are tokenized together so multi-line constructs
 * mostly keep their colors, even though a diff only shows fragments of a file.
 */
export async function highlightLines(lines: string[], filename: string): Promise<Token[][]> {
  const lang = langFor(filename);
  if (!lang || lines.length > 4000) return lines.map((l) => [{ content: l }]);
  const h = await getHighlighter();
  if (!h.getLoadedLanguages().includes(lang)) await h.loadLanguage(lang);
  const { tokens } = h.codeToTokens(lines.join("\n"), { lang, theme: "github-dark-default" });
  return tokens.map((line) => line.map((t) => ({ content: t.content, color: t.color })));
}
