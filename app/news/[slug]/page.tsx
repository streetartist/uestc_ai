"use client";

import { HomeCover } from "@/app/home/HomeCover";
import { UserLink } from "@/app/components/UserLink";
import { useParams } from "next/navigation";
import { hasInlineCover, storyCover } from "@/app/lib/catalog";
import { AppShell } from "@/app/components/AppShell";
import { ArticleReader } from "@/app/components/ArticleReader";
import { contentKindLabels as kindLabels } from "@/app/lib/contentKinds";
import { PageError, PageLoading } from "@/app/components/ui";
import type { ContentItem } from "@/app/lib/domain";
import { stripRepeatedLead } from "@/app/lib/markdownDisplay";
import { formatBeijing } from "@/app/lib/time";
import { useApiResource } from "@/app/lib/useApiResource";

export default function ArticlePage() {
  const params = useParams<{ slug: string }>();
  const { data, loading, error, reload } = useApiResource<ContentItem>(params.slug ? `/content/${params.slug}` : null);
  const work = data?.kind === "work";
  const cover = data && storyCover(data);
  return <AppShell variant="detail" title={data?.title ?? "文章"}
    back={work ? { href: "/works", label: "作品" } : { href: "/news", label: "资讯" }}>
    {loading ? <PageLoading /> : error || !data ? <PageError message={error || "文章不存在。"} retry={reload} /> : <>
      <div className="reading-byline">
        <span>{kindLabels[data.kind] ?? data.kind}</span>
        <UserLink id={data.author_id} name={data.author ?? "UESTC AI 社"} />
        {data.published_at ? <time dateTime={data.published_at}>{formatBeijing(data.published_at, { dateStyle: "long" })}</time> : "尚未发布"}
      </div>
      {cover && !hasInlineCover(cover, data.body_md) && <div className="lab-cover reading-cover"><HomeCover src={cover} /></div>}
      <div className="reading-detail-page journal-detail-page"><ArticleReader key={data.id} articleId={data.id} markdown={stripRepeatedLead(data.body_md ?? "", data.title)} /></div>
    </>}
  </AppShell>;
}
