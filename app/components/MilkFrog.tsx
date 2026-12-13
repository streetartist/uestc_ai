"use client";

import { useEffect, useRef, useState } from "react";
import { drawPond, makePortrait } from "@/app/lib/milkFrog";

export default function MilkFrog({ active, onExit }: { active: boolean; onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const petRef = useRef<HTMLButtonElement>(null);
  const scene = useRef({ time: 0, calm: 0 });
  const [happy, setHappy] = useState(false);
  const [original, setOriginal] = useState(false);
  const [image, setImage] = useState<HTMLImageElement | null>();

  useEffect(() => {
    const portrait = new Image();
    portrait.onload = () => setImage(portrait);
    portrait.onerror = () => setImage(null);
    portrait.src = "/terminal/naiwa.png";
    return () => { portrait.onload = null; portrait.onerror = null; };
  }, []);

  useEffect(() => {
    if (active) petRef.current?.focus({ preventScroll: true });
  }, [active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!active || !canvas || !image) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const frame = scene.current;
    let width = 0, height = 0, last = 0, request = 0;
    let portrait: CanvasImageSource = image;
    const tick = (now: number) => {
      if (now - last >= 1000 / 20) {
        const elapsed = Math.min((now - last) / 1000, .1);
        last = now;
        frame.time += elapsed;
        frame.calm = Math.max(0, Math.min(1, frame.calm + (happy ? 1 : -1) * elapsed * 1.7));
        drawPond(ctx, width, height, frame.time, frame.calm, portrait);
      }
      request = requestAnimationFrame(tick);
    };
    const resize = () => {
      cancelAnimationFrame(request);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const density = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      ctx.setTransform(density, 0, 0, density, 0, 0);
      portrait = original ? image : makePortrait(image, width, height, density);
      if (motion.matches) frame.calm = Number(happy);
      drawPond(ctx, width, height, frame.time, frame.calm, portrait);
      last = performance.now();
      if (!motion.matches) request = requestAnimationFrame(tick);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    motion.addEventListener("change", resize);
    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      motion.removeEventListener("change", resize);
    };
  }, [active, happy, original, image]);

  function pet() {
    setHappy(value => !value);
    petRef.current?.focus({ preventScroll: true });
  }

  return <section className="wt-frog" aria-label="奶娃的眼泪">
    <canvas ref={canvasRef} onClick={pet} role="img"
      aria-label={happy ? "雨停了，奶娃闭上眼睛，头顶浮起一颗爱心。" : "奶娃侧着身子，双手捧着圆肚子，眼泪从眼角滑落，滴进水面。"} />
    <div className="wt-frog-controls">
      <span role="status"><b aria-hidden="true">&gt;</b> {image === null ? "奶娃的图片未找到。" : !image ? "听，下雨了…" : happy ? "谢谢你陪我，雨停了。" : "陪我听一会儿雨吧。"}</span>
      <button type="button" className="wt-frog-mode" disabled={!image} onClick={() => {
        setOriginal(value => !value);
        petRef.current?.focus({ preventScroll: true });
      }}>{original ? "看字符画" : "看原图"}</button>
      <button ref={petRef} type="button" onClick={pet}><kbd>空格</kbd>{happy ? "再听雨" : "摸摸头"}</button>
      <button type="button" onClick={onExit}><kbd>Esc</kbd>返回终端</button>
    </div>
  </section>;
}
