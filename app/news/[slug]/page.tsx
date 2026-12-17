import { publicNewsArticle } from "../publicNews";
import { NewsArticle } from "./NewsArticle";
import "./article.css";

export const dynamic = "force-dynamic";

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <NewsArticle key={slug} slug={slug} initial={await publicNewsArticle(slug)} />;
}
