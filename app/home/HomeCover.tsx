import Image from "next/image";
import { useState, type ReactNode } from "react";
import { StatusMascot } from "@/app/components/StatusMascot";
import { resolveMarkdownUrl } from "@/app/lib/api";
import { storyCover, storyImages, type PaperPoster } from "@/app/lib/catalog";
import type { ContentItem } from "@/app/lib/domain";
import { useApiResource } from "@/app/lib/useApiResource";
import { PaperCover } from "./PaperCover";
import "./cover.css";

export function MissingCover({ broken = false }: { broken?: boolean }) {
  return <span className="lab-missing-cover" data-broken={broken}>
    <StatusMascot mood={broken ? "fixing" : "empty"} />
    <span>{broken ? "图片未找到" : "图片未上传"}</span>
  </span>;
}

function CoverFile({ urls, fallback }: { urls: string[]; fallback?: ReactNode }) {
  const [index, setIndex] = useState(0);
  const src = urls[index];
  if (!src) return fallback ?? <MissingCover broken />;
  return <Image key={src} className="lab-cover-image" src={src} alt="" unoptimized width={1672} height={941}
    onError={() => setIndex(index + 1)} />;
}

export function HomeCover({ src, alternates = [], fallback }: {
  src?: string | PaperPoster | null; alternates?: string[]; fallback?: ReactNode;
}) {
  if (src && typeof src === "object") return <PaperCover {...src} />;
  const resolved = [src, ...alternates].map(url => resolveMarkdownUrl(url?.trim()));
  const urls = Array.from(new Set(resolved.filter((url): url is string => !!url)));
  return urls.length ? <CoverFile key={JSON.stringify(urls)} urls={urls} fallback={fallback} /> : fallback ?? <MissingCover />;
}

// Public listings omit the body. Only read the article when its thumbnail
// is absent or failed, using the same public resource cache as the reader.
function ArticleImages({ item, failed }: { item: ContentItem; failed?: string }) {
  const { data, loading } = useApiResource<ContentItem>(
    item.body_md == null && item.slug ? `/content/${encodeURIComponent(item.slug)}` : null,
  );
  if (loading) return null;
  const [first, ...rest] = storyImages(data ?? item, failed);
  if (!first) return <MissingCover broken={!!failed} />;
  return <HomeCover src={first} alternates={rest} />;
}

export function ArticleCover({ item }: { item: ContentItem }) {
  const src = storyCover(item);
  return <HomeCover src={src} fallback={<ArticleImages item={item} failed={typeof src === "string" ? src : undefined} />} />;
}
