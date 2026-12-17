"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { bindLinkedPanels } from "./linkedPanels";
import { ScrollFeedback } from "@/app/components/ScrollFeedback";
import { HomeFooter } from "./HomeFooter";
import { HomeHeader } from "./HomeHeader";
import { usePageMotion } from "./usePageMotion";

export function LabShell({ children, pageTitle }: { children: React.ReactNode; pageTitle?: string }) {
  const main = usePageMotion();
  const pathname = usePathname();
  useEffect(() => {
    if (!pageTitle) return;
    const previous = document.title;
    const title = pageTitle + " | UESTC AI 社";
    document.title = title;
    return () => {
      if (document.title === title) document.title = previous;
    };
  }, [pageTitle]);
  useEffect(() => {
    if (main.current && ["/", "/problems", "/works", "/leaderboard", "/news", "/preview/mascot"].includes(pathname)) {
      return bindLinkedPanels(main.current);
    }
  }, [main, pathname]);
  return <div className="lab">
    <ScrollFeedback />
    <HomeHeader />
    <main ref={main} id="main-content" tabIndex={-1}>{children}</main>
    <HomeFooter />
  </div>;
}
