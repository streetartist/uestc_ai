import type { Nodes } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import type { Competition, ContentItem, Problem, Track } from "./domain";
import type { MascotMood } from "./mascot";

const sampleSlug = "paper-city-2027";
const sampleSuffix = "（虚构样例）";
// Sample posters are typed separately from URLs. Never interpret a user URL as a poster name.
type ChallengeTheme = { series: "fold" | "sound" | "neon" | "map"; mood: MascotMood };
export type PaperPoster =
  | { poster: "festival" | "notice" | "postcard" | "walk" }
  | ({ poster: "challenge"; code: string } & ChallengeTheme);

const storyPosters = new Map<string, PaperPoster>([
  ["paper-city-demo-open", { poster: "notice" }],
  ["paper-city-postcards", { poster: "postcard" }],
  ["paper-city-night-walk", { poster: "walk" }],
]);

const challenges = new Map<string, ChallengeTheme>([
  ["folding-bridge", { series: "fold", mood: "thinking" }],
  ["clockwork-window", { series: "fold", mood: "repaired" }],
  ["portable-kiosk", { series: "fold", mood: "idea" }],
  ["rainy-market", { series: "sound", mood: "melon" }],
  ["station-chimes", { series: "sound", mood: "roger" }],
  ["quiet-alley", { series: "sound", mood: "morning" }],
  ["lantern-wayfinding", { series: "neon", mood: "searching" }],
  ["shopfront-letters", { series: "neon", mood: "yay" }],
  ["postcard-route", { series: "map", mood: "found" }],
  ["midnight-library", { series: "map", mood: "night" }],
]);

// Preserve document order, including references defined after the image. Parsing
// the Markdown keeps attachments, comments and examples in code out of the list.
function bodyImages(markdown?: string, includeHtml = true) {
  if (!markdown || !/!\[|<img\b/i.test(markdown)) return [];
  const definitions = new Map<string, string>();
  const images: Array<string | { identifier: string }> = [];
  function visit(node: Nodes) {
    if (node.type === "definition" && !definitions.has(node.identifier)) definitions.set(node.identifier, node.url);
    if (node.type === "image") images.push(node.url);
    if (node.type === "imageReference") images.push(node);
    if (includeHtml && node.type === "html") {
      // Older posts can use an HTML image. Read only src, never mount the HTML.
      for (const tag of node.value.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<img\b[^>]*>/gi)) {
        const src = tag[0].match(/\ssrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
        if (src) images.push((src[1] || src[2] || src[3]).replaceAll("&amp;", "&"));
      }
    }
    if ("children" in node) node.children.forEach(visit);
  }
  visit(fromMarkdown(markdown));
  return images.map(image => typeof image === "string" ? image : definitions.get(image.identifier));
}

function uniqueImages(candidates: (string | null | undefined)[]) {
  const images = new Map<string, string>();
  for (const candidate of candidates) {
    const url = candidate?.trim();
    if (!url || url.length > 2048 || /^(?:\/\/|#|\?)|[\\\p{Cc}]/u.test(url)) continue;
    if (/^[^/?#]*:/.test(url) && !/^https?:\/\/[^/]/i.test(url)) continue;
    // The list API percent-encodes asset names while the editor keeps Unicode.
    const key = imageKey(url);
    if (!images.has(key)) images.set(key, url);
  }
  return [...images.values()];
}

function imageKey(url: string) {
  try { return decodeURI(url); } catch { return url; }
}

// Keep the image at its original position on detail pages. Markdown renders
// native images but deliberately does not render arbitrary embedded HTML.
export function hasInlineCover(cover: string | PaperPoster | null | undefined, markdown?: string) {
  return typeof cover === "string" && bodyImages(markdown, false)
    .some(url => url && imageKey(url) === imageKey(cover));
}

// Only plain, same-origin upload paths support preview variants. Do not
// rewrite signed URLs, external images or links with an existing query.
export function isUploadedImage(url: string) {
  return /^\/api\/markdown-assets\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(url);
}

// The widest article column is 1040 CSS pixels. Supply one set of candidates
// for the browser preload scanner, standalone covers and inline figures.
export function articleImageSources(url: string, max: "card" | "reader" | "article" = "article") {
  const card = url + "?preview=card 800w";
  const reader = card + ", " + url + "?preview=reader 1080w";
  const candidates = {
    card: url + "?preview=thumb 512w, " + card,
    reader,
    article: reader + ", " + url + "?preview=article 1440w",
  };
  return { src: url + "?preview=" + max, srcSet: candidates[max], sizes: "min(94vw, 1196px)" };
}

export function storyImages(item: ContentItem, failed?: string) {
  const images = uniqueImages([item.cover_url, item.cover_image_url, ...bodyImages(item.body_md)]);
  return failed ? images.filter(url => imageKey(url) !== imageKey(failed)) : images;
}

export function storyCover(item: ContentItem) {
  return storyImages(item)[0] ?? storyPosters.get(item.slug);
}

const wujieProblems = new Map([
  ["wujie-human-activity-recognition", "deep-learning"],
  ["wujie-open-world-agent", "world-exploration"],
  ["wujie-robot-arm-agent", "embodied-agent"],
]);

export function competitionArt(competition: Competition) {
  const paperCity = competition.slug === sampleSlug;
  const isSample = paperCity && competition.name.endsWith(sampleSuffix);
  const [first, ...alternates] = uniqueImages([
    competition.cover_url, ...bodyImages(competition.config?.overview_md),
    competition.slug === "wujie-cup-2026" ? "/visuals/wujie-poster.webp" : null,
  ]);
  return {
    isSample,
    name: isSample ? competition.name.slice(0, -sampleSuffix.length) : competition.name,
    summary: isSample ? competition.summary?.replace("。", "。\n") : competition.summary,
    cover: first ?? (paperCity ? { poster: "festival" as const } : null),
    alternates,
  };
}

export function problemPreview(competitionSlug: string, problem: Problem):
  { cover: string; video: string } | { cover: string | PaperPoster | null; video?: undefined } {
  const upload = uniqueImages([problem.cover_url, ...bodyImages(problem.statement_md)])[0];
  if (upload) return { cover: upload };
  const demo = competitionSlug === "wujie-cup-2026" && wujieProblems.get(problem.slug);
  if (demo) {
    const path = `/visuals/videos/${demo}`;
    return { cover: `${path}-poster.jpg`, video: `${path}.mp4` };
  }
  const challenge = competitionSlug === sampleSlug && challenges.get(problem.slug);
  return { cover: challenge ? { poster: "challenge", ...challenge, code: problem.code } : null };
}

export function problemCover(competitionSlug: string, problem: Problem) {
  return problemPreview(competitionSlug, problem).cover;
}

export function trackCover(competitionSlug: string, problems: Problem[]) {
  // An upload on any problem takes precedence over all built-in examples.
  return problems.find(problem => problem.cover_url)?.cover_url
    ?? problems.map(problem => problemCover(competitionSlug, problem)).find(Boolean);
}

export function competitionPhase(competition: Competition, now: number) {
  if (competition.status === "draft") return "筹备中";
  if (competition.status === "archived") return "已归档";
  if (competition.status !== "published") return competition.status;
  const { starts_at: start, ends_at: end, registration_opens_at: opens, registration_closes_at: closes } = competition;
  if (end && now >= Date.parse(end)) return "已结束";
  if (start && now >= Date.parse(start)) return "比赛中";
  if (closes && now >= Date.parse(closes)) return "报名已截止";
  if (opens && now < Date.parse(opens)) return "报名未开始";
  if (opens && now >= Date.parse(opens)) return "报名中";
  return "已发布";
}

export type ProblemListing = Problem & { track: Track; competition_slug: string };

export function problemStatus(status: string) {
  return status === "published" ? "正式赛题" : status === "draft" ? "草稿" : "候选赛题";
}

export type ProblemFilters = {
  query: string;
  competition: string;
  track: string;
  statuses: string[];
  difficulties: number[];
  order: "code" | "easiest" | "hardest";
};

export type LibrarySettings = ProblemFilters & { view: "grid" | "list" };

export function librarySettings(params: URLSearchParams): LibrarySettings {
  const order = params.get("order");
  return {
    query: params.get("query") ?? "",
    competition: params.get("competition") ?? "",
    track: params.get("track") ?? "",
    statuses: [...new Set(params.getAll("statuses").filter(Boolean))],
    difficulties: [...new Set(params.getAll("difficulties").filter(value => /^[1-5]$/.test(value)).map(Number))],
    order: order === "easiest" || order === "hardest" ? order : "code",
    view: params.get("view") === "list" ? "list" : "grid",
  };
}

export function updateLibraryParams(params: URLSearchParams, changes: Partial<LibrarySettings>) {
  for (const [key, value] of Object.entries(changes)) {
    params.delete(key);
    if (!value || (key === "order" && value === "code") || (key === "view" && value === "grid")) continue;
    if (Array.isArray(value)) value.forEach(item => params.append(key, String(item)));
    else params.set(key, value);
  }
}

const codeOrder = new Intl.Collator("zh-CN", { numeric: true });

export function filterProblems(items: ProblemListing[], filters: ProblemFilters) {
  const { query, competition, track, statuses, difficulties, order } = filters;
  const needle = query.trim().toLowerCase();
  const result = items.filter(item => (
    (!competition || item.competition_slug === competition) &&
    (!track || item.track.name === track) &&
    (!statuses.length || statuses.includes(item.status)) &&
    (!difficulties.length || (item.difficulty != null && difficulties.includes(item.difficulty))) &&
    (!needle || [item.code, item.title, item.summary, item.track.name].join(" ").toLowerCase().includes(needle))
  ));
  if (order === "code") return result.sort((a, b) => codeOrder.compare(a.code, b.code));
  const direction = order === "easiest" ? 1 : -1;
  return result.sort((a, b) => a.difficulty == null || b.difficulty == null ? Number(a.difficulty == null) - Number(b.difficulty == null) : direction * (a.difficulty - b.difficulty));
}
