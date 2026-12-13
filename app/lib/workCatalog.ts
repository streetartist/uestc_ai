import type { ContentItem, PublicWork } from "./domain";

export type WorkKind = "competition" | "community";

export type WorkEntry = {
  kind: WorkKind;
  title: string;
  href: string;
  date: string | null;
  authors: { id?: string | null; name: string }[];
  cover?: string | null;
  summary: string;
  track?: string;
};

export function collectWorks(submissions: PublicWork[], posts: ContentItem[]): WorkEntry[] {
  return [
    ...submissions.map(item => ({
      kind: "competition" as const, title: item.title, href: `/works/${item.id}`,
      date: item.version.created_at, authors: item.team_members ?? [],
      track: item.track_slug,
      summary: [item.competition_name, item.track_name, item.problem_code, item.team_name].join(" · "),
    })),
    ...posts.map(item => ({
      kind: "community" as const, title: item.title, href: `/news/${item.slug}`,
      date: item.published_at, authors: [{ id: item.author_id, name: item.author || "UESTC AI 社" }],
      summary: item.excerpt, cover: item.cover_image_url || item.cover_url,
    })),
  ];
}

export function filterWorks(entries: WorkEntry[], params: URLSearchParams) {
  const category = params.get("kind");
  const kind = category === "competition" || category === "community" ? category : "";
  const query = params.get("query")?.trim().toLowerCase() ?? "";
  const track = kind === "community" ? "" : params.get("track") ?? "";
  const oldest = params.get("order") === "oldest";
  const list = entries.filter(item => (
    (!kind || kind === item.kind) && (!track || track === item.track) &&
    (!query || [item.title, item.summary, ...item.authors.map(author => author.name)].join(" ").toLowerCase().includes(query))
  ));
  list.sort((a, b) => {
    if (!a.date || !b.date) return Number(Boolean(b.date)) - Number(Boolean(a.date));
    return (Date.parse(a.date) - Date.parse(b.date)) * (oldest ? 1 : -1);
  });
  return { list, kind, query, track, oldest } as const;
}
