import { useState, type ReactNode } from "react";
import { StatusMascot } from "@/app/components/StatusMascot";
import { resolveMarkdownUrl } from "@/app/lib/api";
import { articleImageSources, isUploadedImage, storyCover, storyImages, type PaperPoster } from "@/app/lib/catalog";
import type { ContentItem } from "@/app/lib/domain";
import { useApiResource } from "@/app/lib/useApiResource";
import { PaperCover } from "./PaperCover";
import "./cover.css";

export function MissingCover({ broken = false, still }: { broken?: boolean; still?: boolean }) {
  return <span className="lab-missing-cover" data-broken={broken}>
    <StatusMascot mood={broken ? "fixing" : "empty"} still={still} />
    <span>{broken ? "图片未找到" : "图片未上传"}</span>
  </span>;
}

type CoverOptions = { preview?: "card" | "article"; eager?: boolean };
type CoverSource = { src: string; srcSet?: string; sizes?: string; fetchPriority?: "high" };

function CoverFile({ files, fallback, eager }: { files: CoverSource[]; fallback?: ReactNode; eager?: boolean }) {
  const [index, setIndex] = useState(0);
  const file = files[index];
  if (!file) return fallback ?? <MissingCover broken />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img key={file.src} className="lab-cover-image" {...file} alt="" width={1672} height={941}
    loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setIndex(index + 1)} />;
}

export function HomeCover({ src, alternates = [], fallback, preview, eager }: CoverOptions & {
  src?: string | PaperPoster | null; alternates?: string[]; fallback?: ReactNode;
}) {
  if (src && typeof src === "object") return <PaperCover {...src} />;
  const files = new Map<string, CoverSource>();
  for (const value of [src, ...alternates]) {
    const path = value?.trim();
    if (!path) continue;
    const url = resolveMarkdownUrl(path);
    if (!url || files.has(url)) continue;
    if (preview && isUploadedImage(path)) {
      const card = url + "?preview=card";
      if (preview === "card") {
        files.set(card, { src: card, srcSet: url + "?preview=thumb 512w, " + card + " 800w",
          sizes: (eager ? "" : "auto, ") + "(max-width: 640px) 94vw, (max-width: 980px) 33vw, max(292px, 22.2vw)" });
      } else {
        const article = articleImageSources(url);
        files.set(article.src, { ...article, fetchPriority: eager ? "high" : undefined });
      }
    }
    files.set(url, { src: url });
  }
  if (!files.size) return fallback ?? <MissingCover />;
  const sources = Array.from(files.values());
  return <CoverFile key={JSON.stringify(sources)} files={sources} fallback={fallback} eager={eager} />;
}

// Public listings omit the body. Only read the article when its thumbnail
// is absent or failed, using the same public resource cache as the reader.
function ArticleImages({ item, failed, ...options }: CoverOptions & { item: ContentItem; failed?: string }) {
  const { data, loading } = useApiResource<ContentItem>(
    item.body_md == null && item.slug ? `/content/${encodeURIComponent(item.slug)}` : null,
  );
  if (loading) return null;
  const [first, ...rest] = storyImages(data ?? item, failed);
  if (!first) return <MissingCover broken={!!failed} still={options.preview === "card"} />;
  return <HomeCover src={first} alternates={rest} {...options} />;
}

export function ArticleCover({ item, ...options }: CoverOptions & { item: ContentItem }) {
  const src = storyCover(item);
  return <HomeCover src={src} {...options} fallback={<ArticleImages item={item} {...options} failed={typeof src === "string" ? src : undefined} />} />;
}
