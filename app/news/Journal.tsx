"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { CatalogState } from "@/app/catalog/CatalogState";
import { CatalogSearch, changeCatalog } from "@/app/catalog/CatalogTools";
import { UserLink } from "@/app/components/UserLink";
import { ArticleCover } from "@/app/home/HomeCover";
import type { ContentItem } from "@/app/lib/domain";
import { formatBeijing } from "@/app/lib/time";
import { useApiResource } from "@/app/lib/useApiResource";

const categories = new Map([
  ["", "全部"], ["announcement", "公告"], ["blog", "文章"], ["research", "题目调研"], ["event", "活动"],
]);

export function Journal({ initial }: { initial: ContentItem[] | null }) {
  const params = useSearchParams();
  const { data, loading, error, reload } = useApiResource<ContentItem[]>("/content", initial);
  const current = params.get("kind") ?? "";
  const kind = categories.has(current) ? current : "";
  const query = params.get("query") ?? "";
  const needle = query.trim().toLowerCase();
  const filtered = Boolean(kind || needle);
  const items = (data ?? []).filter(item => item.kind !== "work" && (!kind || item.kind === kind) &&
    [item.title, item.excerpt, item.author].join(" ").toLowerCase().includes(needle));
  const reset = () => changeCatalog({ kind: "", query: "" });
  return <>
    <header className="catalog-title library-title">
      <h1>资讯</h1>
      <CatalogSearch label="搜索资讯" placeholder="搜索标题、摘要或作者" value={query}
        change={query => changeCatalog({ query })} />
    </header>
    <div className="library-tools">
      <div className="library-tracks" role="group" aria-label="资讯分类">
        {[...categories].map(([key, label]) => <button key={key} type="button" aria-pressed={kind === key}
          onClick={() => changeCatalog({ kind: key })}>{label}</button>)}
      </div>
      <div className="library-options">
        <Link className="catalog-shortcut" href="/contribute">发表文章<ArrowUpRight size={15} /></Link>
      </div>
    </div>
    {loading || error || !items.length ?
      <CatalogState loading={loading} error={error} reload={reload} label="资讯"
        empty={filtered ? "没有找到匹配的资讯" : "还没有发布资讯"} emptyMood={filtered ? "not-found" : "idea"}
        onReset={filtered ? reset : undefined} /> :
      <section className="journal" key={kind} aria-label="最新资讯">
        <span className="sr-only" role="status">共 {items.length} 篇内容</span>
        {items.map((item, index) => <article key={item.id}>
          <div className="lab-cover"><ArticleCover item={item} preview="card" eager={index < 3} /></div>
          <div className="journal-copy">
            <div className="journal-meta">
              <span>{categories.get(item.kind) ?? "文章"}</span>
              {item.published_at && <time dateTime={item.published_at}>{formatBeijing(item.published_at, { dateStyle: "long" })}</time>}
            </div>
            <h2><Link prefetch={false} href={`/news/${item.slug}`}>{item.title}<ArrowUpRight size={20} strokeWidth={1.5} /></Link></h2>
            {item.excerpt && <p>{item.excerpt}</p>}
            <div className="journal-author"><UserLink id={item.author_id} name={item.author ?? "UESTC AI 社"} /></div>
          </div>
        </article>)}
      </section>}
  </>;
}
