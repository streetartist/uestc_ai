import Image from "next/image";
import { useState, type ReactNode } from "react";
import { StatusMascot } from "@/app/components/StatusMascot";
import { resolveMarkdownUrl } from "@/app/lib/api";
import { storyCover, storyImages, type PaperPoster } from "@/app/lib/catalog";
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

type CoverOptions = { thumbnail?: boolean; eager?: boolean };
const uploadedImage = /^\/api\/markdown-assets\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

function CoverFile({ urls, fallback, eager }: { urls: string[]; fallback?: ReactNode; eager?: boolean }) {
  const [index, setIndex] = useState(0);
  const src = urls[index];
  if (!src) return fallback ?? <MissingCover broken />;
  return <Image key={src} className="lab-cover-image" src={src} alt="" unoptimized width={1672} height={941}
    loading={eager ? "eager" : "lazy"} onError={() => setIndex(index + 1)} />;
}

export function HomeCover({ src, alternates = [], fallback, thumbnail, eager }: CoverOptions & {
  src?: string | PaperPoster | null; alternates?: string[]; fallback?: ReactNode;
}) {
  if (src && typeof src === "object") return <PaperCover {...src} />;
  const resolved = [src, ...alternates].flatMap(value => {
    const url = value?.trim();
    // Only our own uploads support this variant. Preserve signed and external URLs.
    return thumbnail && url && uploadedImage.test(url) ? [url + "?preview=card", url] : [url];
  }).map(url => resolveMarkdownUrl(url));
  const urls = Array.from(new Set(resolved.filter((url): url is string => !!url)));
  return urls.length ? <CoverFile key={JSON.stringify(urls)} urls={urls} fallback={fallback} eager={eager} /> : fallback ?? <MissingCover />;
}

// Public listings omit the body. Only read the article when its thumbnail
// is absent or failed, using the same public resource cache as the reader.
function ArticleImages({ item, failed, ...options }: CoverOptions & { item: ContentItem; failed?: string }) {
  const { data, loading } = useApiResource<ContentItem>(
    item.body_md == null && item.slug ? `/content/${encodeURIComponent(item.slug)}` : null,
  );
  if (loading) return null;
  const [first, ...rest] = storyImages(data ?? item, failed);
  if (!first) return <MissingCover broken={!!failed} still={options.thumbnail} />;
  return <HomeCover src={first} alternates={rest} {...options} />;
}

export function ArticleCover({ item, ...options }: CoverOptions & { item: ContentItem }) {
  const src = storyCover(item);
  return <HomeCover src={src} {...options} fallback={<ArticleImages item={item} {...options} failed={typeof src === "string" ? src : undefined} />} />;
}
