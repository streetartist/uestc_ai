import { PrefetchLink as Link } from "@/app/components/PrefetchLink";
import { StatusMascot, type MascotMood } from "@/app/components/StatusMascot";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

export function CommunityEmpty({ title, description, href, action, onReset, mood = "empty" }: { title: string; description: string; href?: string; action?: string; onReset?: () => void; mood?: MascotMood }) {
  return <div className="community-empty community-empty-with-mascot"><StatusMascot mood={mood} /><div><h3>{title}</h3><p>{description}</p>{onReset ? <button className="text-button" onClick={onReset}>清除筛选<ArrowRight size={15} /></button> : href && action && <Link className="text-button" href={href}>{action}<ArrowRight size={15} /></Link>}</div></div>;
}

export function CommunityCard({ href, title, category, description, context, author, date, visual, index }: { href: string; title: string; category: string; description?: string; context?: string; author?: ReactNode; date?: string; visual?: ReactNode; index?: number }) {
  return <article className="community-card"><Link className="community-card-main" href={href}>{visual && <div className="community-card-visual">{visual}</div>}<div className="community-card-top"><span className="community-category">{category}</span>{context && <span className="community-card-context">{context}</span>}{index !== undefined && <span className="community-card-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>}</div><h2>{title}<ArrowRight size={19} /></h2>{description && <p>{description}</p>}</Link>{(author || date) && <div className="community-card-footer">{author && <span>{author}</span>}{date && <time>{date}</time>}</div>}</article>;
}
