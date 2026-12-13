import type { ContentItem } from "./domain";

export const siteAuthor = "UESTC 闻家贤";
export const frontendContributor = { name: "Flash", href: "https://github.com/flash555588" };

// Both series credit the same editors in the article footer, in this order.
// The public list only provides the publishing account, not editorial bylines.
export const editorialCredits = {
  editors: ["朱柏帆", "闻家贤", "李在希", "王浩宇"],
  articles: [
    { title: "科研主题周", slug: "research-week-2026-13" },
    { title: "思政专题", slug: "club-topics-2026-03" },
  ],
};

export function articleAuthors(items: ContentItem[]) {
  const byName = new Map<string, string>();
  for (const item of items) {
    if (item.status !== "published" || !["blog", "event", "research"].includes(item.kind)) continue;
    const name = item.author?.trim();
    if (!name || /@|^(?:平台管理员|管理员|匿名(?:用户)?|admin)$/i.test(name)) continue;
    if (!byName.has(name)) byName.set(name, item.slug);
  }
  return Array.from(byName, ([name, slug]) => ({ name, slug }));
}
