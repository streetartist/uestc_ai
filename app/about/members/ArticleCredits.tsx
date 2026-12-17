"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ContentItem } from "@/app/lib/domain";
import { articleAuthors, editorialCredits } from "@/app/lib/siteCredits";
import { useApiResource } from "@/app/lib/useApiResource";

export function ArticleCredits() {
  const { data } = useApiResource<ContentItem[]>("/content");
  const authors = articleAuthors(data ?? []);

  return <section className="article-credits" aria-labelledby="credits-heading">
    <h2 id="credits-heading">内容团队</h2>
    <dl>
      {authors.length > 0 && <div>
        <dt>文章作者</dt>
        <dd className="credit-names">{authors.map(({ name, slug }) =>
          <Link key={name} href={`/news/${encodeURIComponent(slug)}`}>{name}</Link>
        )}</dd>
      </div>}
      <div>
        <dt>专题编辑</dt>
        <dd className="credit-names">{editorialCredits.editors.map(name => <span key={name}>{name}</span>)}</dd>
      </div>
    </dl>
    <div className="credit-sources">
      {editorialCredits.articles.map(({ title, slug }) =>
        <Link key={slug} href={`/news/${slug}`}>{title}<ArrowUpRight size={15} aria-hidden="true" /></Link>
      )}
    </div>
  </section>;
}
