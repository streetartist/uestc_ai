"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { HomeCover } from "@/app/home/HomeCover";
import { UserLink } from "@/app/components/UserLink";
import { useParams } from "next/navigation";
import { hasInlineCover, storyCover } from "@/app/lib/catalog";
import { AppShell } from "@/app/components/AppShell";
import { ArticleReader, readingMinutes } from "@/app/components/ArticleReader";
import { contentKindLabels as kindLabels } from "@/app/lib/contentKinds";
import { PageError, PageLoading } from "@/app/components/ui";
import type { ContentItem } from "@/app/lib/domain";
import { articleHeading, stripRepeatedLead } from "@/app/lib/markdownDisplay";
import { formatBeijing } from "@/app/lib/time";
import { useApiResource } from "@/app/lib/useApiResource";
import "./article.css";

export default function ArticlePage() {
  const params = useParams<{ slug: string }>();
  const { data, loading, error, reload } = useApiResource<ContentItem>(params.slug ? `/content/${params.slug}` : null);
  const work = data?.kind === "work";
  const cover = data && storyCover(data);
  const back = work ? { href: "/works", label: "作品" } : { href: "/news", label: "资讯" };
  const { series, headline, subtitle } = articleHeading(data?.title ?? "", data?.excerpt);
  const markdown = stripRepeatedLead(data?.body_md ?? "", data?.title ?? "", subtitle);
  const inline = hasInlineCover(cover, data?.body_md);
  const heading = data && !error && !loading ? <header className="journal-heading">
    <div className="reading-byline">
      <Link href={back.href}><ArrowLeft size={15} aria-hidden="true" />{back.label}</Link>
      {data.published_at ? <time dateTime={data.published_at}>{formatBeijing(data.published_at, { dateStyle: "long" })}</time> : "尚未发布"}
      <span>{series ?? kindLabels[data.kind] ?? data.kind}</span>
      <UserLink id={data.author_id} name={data.author ?? "UESTC AI 社"} />
      <span>约 {readingMinutes(markdown)} 分钟读完</span>
    </div>
    <h1 aria-label={data.title}>{headline}</h1>
    {subtitle && <p>{subtitle}</p>}
  </header> : undefined;

  return <AppShell variant="detail" title={data?.title ?? "文章"} back={back} heading={heading}>
    {loading ? <PageLoading /> : error || !data ? <PageError message={error || "文章不存在。"} retry={reload} /> :
      <div className="reading-detail-page journal-detail-page">
        <ArticleReader key={data.id} articleId={data.id} markdown={markdown}
          leadImage={series && inline && typeof cover === "string" ? cover : undefined}
          cover={cover && !inline &&
            <div className="lab-cover reading-cover"><HomeCover src={cover} preview="article" eager /></div>} />
      </div>}
  </AppShell>;
}
