import Link from "next/link";
import { useEffect } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { NetworkDisplay } from "./NetworkDisplay";

export function NeuralHero() {
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 720px) and (prefers-reduced-motion: no-preference)");
    let previous = window.scrollY;
    function finishSwipe() {
      const start = previous;
      previous = window.scrollY;
      const threshold = Math.min(56, window.innerHeight * 0.08);
      if (!mobile.matches || start >= threshold || previous < threshold) return;

      // Let CSS define the shared view. Never pull readers back if they swiped past it.
      const news = document.getElementById("discover");
      if (news && news.getBoundingClientRect().top > parseFloat(getComputedStyle(news).scrollMarginTop) + 1) {
        news.scrollIntoView({ behavior: "smooth" });
      }
    }
    if ("onscrollend" in window) {
      document.addEventListener("scrollend", finishSwipe);
      return () => document.removeEventListener("scrollend", finishSwipe);
    }
    // Older mobile webviews don't emit scrollend.
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(finishSwipe, 160);
    }
    document.addEventListener("scroll", schedule, { passive: true });
    return () => {
      document.removeEventListener("scroll", schedule);
      window.clearTimeout(timer);
    };
  }, []);

  return <section className="lab-hero" aria-labelledby="lab-title">
    <div className="lab-stage">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="lab-mascot" src="/ai-mascot.webp" alt="电子科技大学 AI 社吉祥物"
        srcSet="/ai-mascot-560.webp 560w, /ai-mascot-1024.webp 1024w"
        sizes="(max-width: 720px) min(100vw, 630px), (max-width: 980px) 33vw, min(23vw, 457px)"
        width={2048} height={2048} fetchPriority="high" loading="eager" decoding="async" draggable={false} />
      <NetworkDisplay />
    </div>
    <div className="lab-wrap lab-hero-body">
      <div className="lab-intro">
        <h1 id="lab-title">UESTC AI</h1>
        <p className="lab-name">电子科技大学 AI 社</p>
        <p className="lab-description">从成电出发，用 AI 拓展人类认知与创造的边界。</p>
        <div className="lab-actions">
          <Link className="lab-button primary" href="/competitions">探索赛事<ArrowRight size={18} /></Link>
          <Link className="lab-button" href="/works">浏览作品<ArrowUpRight size={18} /></Link>
        </div>
      </div>
      <div className="lab-hero-base">
        <a className="lab-scroll" href="#discover"><ArrowDown size={16} />向下探索</a>
      </div>
    </div>
  </section>;
}
