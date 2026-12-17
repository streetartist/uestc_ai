"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
type Props = { progress?: number };

export function DeferredParticleCanvas({ progress = 1 }: Props) {
  const placeholder = useRef<HTMLCanvasElement>(null);
  const [Canvas, setCanvas] = useState<ComponentType<Props> | null>(null);
  const enabled = progress > 0;
  useEffect(() => {
    const canvas = placeholder.current;
    if (!enabled || !canvas || !("IntersectionObserver" in window)) return;
    let active = true;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) { window.clearTimeout(timer); timer = 0; return; }
      if (!timer) timer = window.setTimeout(() => {
        observer.disconnect();
        void import("./ParticleTextCanvas").then((module) => {
          if (active) setCanvas(() => module.ParticleTextCanvas);
        }).catch(() => { /* Keep the static image and background readable. */ });
      }, 250);
    });
    observer.observe(canvas);
    return () => { active = false; observer.disconnect(); window.clearTimeout(timer); };
  }, [enabled]);
  return Canvas ? <Canvas progress={progress} /> : <canvas ref={placeholder} className="kinetic-type-backdrop__canvas" aria-hidden="true" />;
}
