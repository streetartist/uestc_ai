"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { bindScrollFeedback } from "@/app/lib/scrollFeedback";
import { bindHeaderOffset } from "@/app/lib/headerOffset";

export function ScrollFeedback() {
  const pathname = usePathname();
  const progressRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const target = document.getElementById("main-content");
    if (!progressRef.current || !buttonRef.current || !target) return;
    const shell = target.closest<HTMLElement>(".app-shell");
    const unbindHeader = shell ? bindHeaderOffset(shell) : () => {};
    const unbindFeedback = bindScrollFeedback(progressRef.current, buttonRef.current, target);
    return () => { unbindHeader(); unbindFeedback(); };
  }, [pathname]);

  return <>
    <div ref={progressRef} className="reading-progress" aria-hidden="true" />
    <button ref={buttonRef} type="button" className="back-to-top" hidden aria-label="回到顶部" title="回到顶部">
      <ArrowUp size={18} aria-hidden="true" />
      <span>顶部</span>
    </button>
  </>;
}
