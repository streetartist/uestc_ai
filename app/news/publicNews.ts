import type { ContentItem } from "@/app/lib/domain";

// Server-only, anonymous reads. No Host-derived origins, forwarded cookies,
// redirects, shared response cache or author-only review metadata.
async function readNews(path: string): Promise<unknown> {
  const origin = process.env.UESTC_NEWS_ORIGIN;
  if (!origin) return null;
  try {
    const response = await fetch(new URL(path, origin), {
      cache: "no-store", credentials: "omit", redirect: "error", signal: AbortSignal.timeout(900),
    });
    return response.ok ? await response.json() : null;
  } catch {
    // The existing authenticated client loader can still fetch the article.
    return null;
  }
}

function published(value: unknown, detail = false): ContentItem | null {
  if (!value || typeof value !== "object") return null;
  const item = value as ContentItem;
  if (item.status !== "published" || typeof item.id !== "string" || typeof item.slug !== "string" ||
      typeof item.title !== "string" || typeof item.kind !== "string" ||
      (detail && typeof item.body_md !== "string")) return null;
  const { id, slug, kind, title, excerpt, status, author, author_id, published_at, cover_image_url, cover_url } = item;
  return { id, slug, kind, title, excerpt, status, author, author_id, published_at, cover_image_url, cover_url,
    ...(detail ? { body_md: item.body_md } : {}) };
}

export async function publicNewsList(): Promise<ContentItem[] | null> {
  const result = await readNews("/api/content");
  if (!Array.isArray(result)) return null;
  return result.map(item => published(item)).filter((item): item is ContentItem => !!item && item.kind !== "work");
}

export async function publicNewsArticle(slug: string): Promise<ContentItem | null> {
  if (!/^[\p{L}\p{N}_-]{1,180}$/u.test(slug)) return null;
  const item = published(await readNews("/api/content/" + encodeURIComponent(slug)), true);
  return item?.slug === slug ? item : null;
}
