"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Hash,
  Pause,
  Play,
  RotateCcw,
  Share2,
} from "lucide-react";
import { useToast } from "@/app/components/ToastProvider";
import {
  type ArenaReplay,
  TAG_LABELS,
  formatDelta,
} from "@/app/arena/types";

/* ============================================================================
 * 1. GOMOKU 15x15 CANVAS RENDERER (Supports Replay + Interactive Human Click)
 * ========================================================================== */

type GomokuFrame = {
  step: number;
  move?: [number, number] | null;
  player?: number | null;
  win_line?: [number, number][] | null;
  meta?: { thought?: string; eval?: number; ms?: number };
};

export function GomokuBoardCanvas({
  frames,
  stepIndex,
  showNumbers = true,
  interactive = false,
  hoverPlayer = 1,
  onCellClick,
  size = 560,
}: {
  frames: GomokuFrame[];
  stepIndex: number;
  showNumbers?: boolean;
  interactive?: boolean;
  hoverPlayer?: number;
  onCellClick?: (row: number, col: number) => void;
  size?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null);

  const boardState = useMemo(() => {
    const N = 15;
    const grid = Array.from({ length: N }, () => Array<number>(N).fill(0));
    const nums = Array.from({ length: N }, () => Array<number>(N).fill(0));
    let lastMove: [number, number] | null = null;
    let winLine: [number, number][] | null = null;
    const clamped = Math.max(0, Math.min(stepIndex, frames.length - 1));
    for (let i = 1; i <= clamped; i++) {
      const f = frames[i];
      if (f?.move && f.player) {
        const [r, c] = f.move;
        if (r >= 0 && r < N && c >= 0 && c < N) {
          grid[r][c] = f.player;
          nums[r][c] = f.step || i;
          lastMove = [r, c];
        }
      }
      if (f?.win_line) winLine = f.win_line;
    }
    return { grid, nums, lastMove, winLine };
  }, [frames, stepIndex]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const N = 15;
    const pad = size * 0.068;
    const cell = (size - pad * 2) / (N - 1);

    // Warm architectural wood board
    const bgGrad = ctx.createLinearGradient(0, 0, size, size);
    bgGrad.addColorStop(0, "#e9d5a8");
    bgGrad.addColorStop(0.5, "#dfc38d");
    bgGrad.addColorStop(1, "#d3b277");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Outer frame border
    ctx.strokeStyle = "#7a5b32";
    ctx.lineWidth = 2;
    ctx.strokeRect(pad - 6, pad - 6, size - pad * 2 + 12, size - pad * 2 + 12);

    // Grid lines
    ctx.strokeStyle = "rgba(62, 43, 21, 0.72)";
    ctx.lineWidth = 1;
    for (let i = 0; i < N; i++) {
      const p = pad + i * cell;
      ctx.beginPath();
      ctx.moveTo(pad, p);
      ctx.lineTo(size - pad, p);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(p, pad);
      ctx.lineTo(p, size - pad);
      ctx.stroke();
    }

    // Coordinates
    ctx.fillStyle = "rgba(62, 43, 21, 0.62)";
    ctx.font = `600 ${Math.max(9, Math.round(size * 0.019))}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < N; i++) {
      const p = pad + i * cell;
      ctx.fillText(String(i), p, pad * 0.42);
      ctx.fillText(String(i), pad * 0.42, p);
    }

    // Star points (Hoshi)
    const stars = [3, 7, 11];
    ctx.fillStyle = "#3e2b15";
    for (const r of stars) {
      for (const c of stars) {
        ctx.beginPath();
        ctx.arc(pad + c * cell, pad + r * cell, Math.max(2.6, cell * 0.11), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Hover ghost stone
    if (interactive && hoverCell) {
      const [hr, hc] = hoverCell;
      if (boardState.grid[hr]?.[hc] === 0) {
        const cx = pad + hc * cell;
        const cy = pad + hr * cell;
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = hoverPlayer === 1 ? "#171715" : "#faf9f5";
        ctx.fill();
        ctx.restore();
      }
    }

    // Stones
    const rad = cell * 0.43;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const val = boardState.grid[r][c];
        if (!val) continue;
        const cx = pad + c * cell;
        const cy = pad + r * cell;

        // Soft shadow
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx + 1.5, cy + 2, rad, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(25, 18, 10, 0.28)";
        ctx.fill();
        ctx.restore();

        const grad = ctx.createRadialGradient(
          cx - rad * 0.32,
          cy - rad * 0.32,
          rad * 0.1,
          cx,
          cy,
          rad
        );
        if (val === 1) {
          grad.addColorStop(0, "#52524c");
          grad.addColorStop(0.35, "#23231f");
          grad.addColorStop(1, "#0d0d0b");
        } else {
          grad.addColorStop(0, "#ffffff");
          grad.addColorStop(0.65, "#efeee8");
          grad.addColorStop(1, "#c8c5ba");
        }
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = val === 1 ? "#0a0a09" : "#9c998f";
        ctx.lineWidth = 0.8;
        ctx.stroke();

        const isLast =
          boardState.lastMove && boardState.lastMove[0] === r && boardState.lastMove[1] === c;
        if (showNumbers) {
          ctx.fillStyle = isLast ? "#ef4444" : val === 1 ? "#ebe9df" : "#22221d";
          ctx.font = `700 ${Math.max(9, Math.round(cell * 0.36))}px ui-monospace, monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(boardState.nums[r][c]), cx, cy + 0.5);
        } else if (isLast) {
          ctx.beginPath();
          ctx.arc(cx, cy, rad * 0.26, 0, Math.PI * 2);
          ctx.fillStyle = "#bd3826";
          ctx.fill();
        }
      }
    }

    // Winning 5-in-a-row beam
    if (boardState.winLine && boardState.winLine.length >= 2) {
      const first = boardState.winLine[0];
      const last = boardState.winLine[boardState.winLine.length - 1];
      ctx.save();
      ctx.strokeStyle = "#bd3826";
      ctx.lineWidth = Math.max(4, cell * 0.18);
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(189, 56, 38, 0.75)";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(pad + first[1] * cell, pad + first[0] * cell);
      ctx.lineTo(pad + last[1] * cell, pad + last[0] * cell);
      ctx.stroke();
      ctx.restore();
    }
  }, [boardState, hoverCell, hoverPlayer, interactive, showNumbers, size]);

  function pixelToCell(e: React.MouseEvent<HTMLCanvasElement>): [number, number] | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * size;
    const y = ((e.clientY - rect.top) / rect.height) * size;
    const pad = size * 0.068;
    const cell = (size - pad * 2) / 14;
    const c = Math.round((x - pad) / cell);
    const r = Math.round((y - pad) / cell);
    if (r >= 0 && r < 15 && c >= 0 && c < 15) return [r, c];
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      style={{ cursor: interactive ? "pointer" : "default", width: "100%", maxWidth: size, aspectRatio: "1 / 1" }}
      onMouseMove={(e) => {
        if (interactive) setHoverCell(pixelToCell(e));
      }}
      onMouseLeave={() => setHoverCell(null)}
      onClick={(e) => {
        if (!interactive || !onCellClick) return;
        const pos = pixelToCell(e);
        if (pos) onCellClick(pos[0], pos[1]);
      }}
    />
  );
}

/* ============================================================================
 * 2. 2D ROBOT SOCCER CANVAS RENDERER (60fps Frame Interpolation!)
 * ========================================================================== */

type SoccerFrame = {
  t: number;
  s: [number, number];
  b: [number, number];
  p1: [number, number, number][];
  p2: [number, number, number][];
  ev?: string;
  k?: { team: number; idx: number; x: number; y: number }[];
  meta?: Record<string, { thought?: string; eval?: number; ms?: number }>;
};

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number) {
  const diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

export function SoccerFieldCanvas({
  frames,
  floatStep,
  width = 760,
}: {
  frames: SoccerFrame[];
  floatStep: number;
  width?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const height = Math.round(width * 0.64);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !frames.length) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const maxIdx = frames.length - 1;
    const clamped = Math.max(0, Math.min(floatStep, maxIdx));
    const idx0 = Math.floor(clamped);
    const idx1 = Math.min(maxIdx, idx0 + 1);
    const frac = clamped - idx0;

    const f0 = frames[idx0];
    const f1 = frames[idx1];
    // Avoid interpolating across a goal kickoff teleport!
    const teleport = Boolean(f0.ev || f1.ev || Math.hypot(f1.b[0] - f0.b[0], f1.b[1] - f0.b[1]) > 25);
    const alpha = teleport ? 0 : frac;

    const padX = 24;
    const padY = 20;
    const fw = width - padX * 2;
    const fh = height - padY * 2;
    const sx = (x: number) => padX + (x / 100) * fw;
    const sy = (y: number) => padY + (y / 64) * fh;
    const sr = (r: number) => (r / 100) * fw;

    // Pitch outer border
    ctx.fillStyle = "#183b24";
    ctx.fillRect(0, 0, width, height);

    // Striped turf
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#24663a" : "#205c34";
      ctx.fillRect(padX + (fw / stripes) * i, padY, fw / stripes + 0.5, fh);
    }

    // White pitch markings
    ctx.strokeStyle = "rgba(248, 250, 245, 0.85)";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(padX, padY, fw, fh);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(sx(50), padY);
    ctx.lineTo(sx(50), padY + fh);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(sx(50), sy(32), sr(9.5), 0, Math.PI * 2);
    ctx.stroke();

    // Penalty boxes
    ctx.strokeRect(sx(0), sy(14), sr(16), sy(50) - sy(14));
    ctx.strokeRect(sx(84), sy(14), sr(16), sy(50) - sy(14));

    // Goals (left & right nets)
    const gy1 = sy(22);
    const gy2 = sy(42);
    const goalDepth = 16;
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(padX - goalDepth, gy1, goalDepth, gy2 - gy1);
    ctx.fillRect(padX + fw, gy1, goalDepth, gy2 - gy1);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.6;
    ctx.strokeRect(padX - goalDepth, gy1, goalDepth, gy2 - gy1);
    ctx.strokeRect(padX + fw, gy1, goalDepth, gy2 - gy1);

    // Ball trail (last 6 ticks)
    const trailStart = Math.max(0, idx0 - 6);
    for (let i = trailStart; i < idx0; i++) {
      const tb = frames[i].b;
      const ratio = (i - trailStart + 1) / (idx0 - trailStart + 1);
      ctx.beginPath();
      ctx.arc(sx(tb[0]), sy(tb[1]), sr(1.3) * ratio, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 245, 190, ${0.22 * ratio})`;
      ctx.fill();
    }

    // Kick shockwave
    if (f0.k && f0.k.length > 0) {
      for (const k of f0.k) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx(k.x), sy(k.y), sr(4.2 + frac * 3.5), 0, Math.PI * 2);
        ctx.strokeStyle = k.team === 1 ? "rgba(96, 165, 250, 0.75)" : "rgba(248, 113, 113, 0.75)";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Draw players
    const drawTeam = (
      arr0: [number, number, number][],
      arr1: [number, number, number][],
      fill: string,
      ring: string
    ) => {
      arr0.forEach((p, idx) => {
        const pNext = arr1[idx] || p;
        const px = sx(lerp(p[0], pNext[0], alpha));
        const py = sy(lerp(p[1], pNext[1], alpha));
        const ang = lerpAngle(p[2], pNext[2], alpha);
        const rad = sr(2.4);

        // Shadow
        ctx.beginPath();
        ctx.arc(px + 2, py + 2.5, rad, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.fill();

        // Direction indicator triangle
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(rad + 5, 0);
        ctx.lineTo(rad - 2, -4.5);
        ctx.lineTo(rad - 2, 4.5);
        ctx.closePath();
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.restore();

        // Body
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ring;
        ctx.stroke();

        // Number
        ctx.fillStyle = "#ffffff";
        ctx.font = `700 ${Math.max(10, Math.round(rad * 0.95))}px ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(idx + 1), px, py + 0.5);
      });
    };

    drawTeam(f0.p1, f1.p1, "#2563eb", "#bfdbfe");
    drawTeam(f0.p2, f1.p2, "#dc2626", "#fecaca");

    // Draw ball
    const bx = sx(lerp(f0.b[0], f1.b[0], alpha));
    const by = sy(lerp(f0.b[1], f1.b[1], alpha));
    const brad = sr(1.65);
    ctx.beginPath();
    ctx.arc(bx + 1.5, by + 2, brad, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fill();

    const bgrad = ctx.createRadialGradient(bx - brad * 0.3, by - brad * 0.3, 1, bx, by, brad);
    bgrad.addColorStop(0, "#ffffff");
    bgrad.addColorStop(0.75, "#f1f5f9");
    bgrad.addColorStop(1, "#94a3b8");
    ctx.beginPath();
    ctx.arc(bx, by, brad, 0, Math.PI * 2);
    ctx.fillStyle = bgrad;
    ctx.fill();
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Goal celebration overlay if recent goal within 12 frames
    let goalTeam = 0;
    for (let back = 0; back <= 10 && idx0 - back >= 0; back++) {
      const ev = frames[idx0 - back].ev;
      if (ev === "GOAL_1") { goalTeam = 1; break; }
      if (ev === "GOAL_2") { goalTeam = 2; break; }
    }
    if (goalTeam) {
      ctx.save();
      ctx.fillStyle = goalTeam === 1 ? "rgba(37, 99, 235, 0.88)" : "rgba(220, 38, 38, 0.88)";
      ctx.fillRect(width * 0.25, height * 0.4, width * 0.5, height * 0.18);
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(width * 0.042)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(goalTeam === 1 ? "GOAL! 蓝队破门得分" : "GOAL! 红队破门得分", width * 0.5, height * 0.49);
      ctx.restore();
    }

    // Broadcast timer pill
    const sec = ((f0.t ?? idx0) * 0.1).toFixed(1);
    ctx.fillStyle = "rgba(15, 23, 20, 0.78)";
    ctx.fillRect(width * 0.5 - 46, 4, 92, 18);
    ctx.fillStyle = "#f8f7f3";
    ctx.font = "600 11px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${f0.s[0]} - ${f0.s[1]}  |  ${sec}s`, width * 0.5, 13);
  }, [floatStep, frames, height, width]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: "100%", maxWidth: width, aspectRatio: "100 / 64" }}
    />
  );
}

/* ============================================================================
 * 3. SNAKE TERRITORY 20x20 CANVAS RENDERER
 * ========================================================================== */

type SnakeFrame = {
  t: number;
  s1: [number, number][];
  s2: [number, number][];
  f: [number, number][];
  d: [string, string];
  crash?: { player: number; pos: [number, number] }[];
  meta?: Record<string, { thought?: string; eval?: number; ms?: number }>;
};

export function SnakeGridCanvas({
  frames,
  stepIndex,
  size = 560,
}: {
  frames: SnakeFrame[];
  stepIndex: number;
  size?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !frames.length) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const frame = frames[Math.max(0, Math.min(stepIndex, frames.length - 1))];
    const N = 20;
    const pad = 16;
    const cell = (size - pad * 2) / N;

    // Dark tactical grid
    ctx.fillStyle = "#121514";
    ctx.fillRect(0, 0, size, size);

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#181d1b" : "#151918";
        ctx.fillRect(pad + c * cell, pad + r * cell, cell, cell);
      }
    }
    ctx.strokeStyle = "#2b3330";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

    // Apples
    for (const [fr, fc] of frame.f || []) {
      const cx = pad + (fc + 0.5) * cell;
      const cy = pad + (fr + 0.5) * cell;
      ctx.save();
      ctx.shadowColor = "rgba(245, 158, 11, 0.7)";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = "#f59e0b";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - cell * 0.1, cy - cell * 0.1, cell * 0.1, 0, Math.PI * 2);
      ctx.fillStyle = "#fef3c7";
      ctx.fill();
      ctx.restore();
    }

    const drawSnake = (
      segs: [number, number][],
      headColor: string,
      tailColor: string,
      dir: string
    ) => {
      if (!segs || !segs.length) return;
      for (let i = segs.length - 1; i >= 0; i--) {
        const [r, c] = segs[i];
        const x = pad + c * cell;
        const y = pad + r * cell;
        const ratio = i / Math.max(1, segs.length - 1);
        const inset = i === 0 ? cell * 0.06 : cell * (0.1 + ratio * 0.1);
        ctx.fillStyle = i === 0 ? headColor : tailColor;
        ctx.globalAlpha = i === 0 ? 1 : Math.max(0.45, 0.95 - ratio * 0.45);
        ctx.fillRect(x + inset, y + inset, cell - inset * 2, cell - inset * 2);
      }
      ctx.globalAlpha = 1;

      // Eyes on head
      const [hr, hc] = segs[0];
      const hx = pad + (hc + 0.5) * cell;
      const hy = pad + (hr + 0.5) * cell;
      const er = cell * 0.11;
      const off = cell * 0.18;
      let e1: [number, number] = [hx + off, hy - off];
      let e2: [number, number] = [hx + off, hy + off];
      if (dir === "LEFT") { e1 = [hx - off, hy - off]; e2 = [hx - off, hy + off]; }
      else if (dir === "UP") { e1 = [hx - off, hy - off]; e2 = [hx + off, hy - off]; }
      else if (dir === "DOWN") { e1 = [hx - off, hy + off]; e2 = [hx + off, hy + off]; }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(e1[0], e1[1], er, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(e2[0], e2[1], er, 0, Math.PI * 2); ctx.fill();
    };

    drawSnake(frame.s1, "#22d3ee", "#0891b2", frame.d?.[0] || "RIGHT");
    drawSnake(frame.s2, "#f87171", "#dc2626", frame.d?.[1] || "LEFT");

    // Crash burst
    if (frame.crash) {
      for (const cr of frame.crash) {
        const [r, c] = cr.pos;
        const cx = pad + (Math.max(0, Math.min(N - 1, c)) + 0.5) * cell;
        const cy = pad + (Math.max(0, Math.min(N - 1, r)) + 0.5) * cell;
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }, [frames, size, stepIndex]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: "100%", maxWidth: size, aspectRatio: "1 / 1" }}
    />
  );
}

/* ============================================================================
 * 4. UNIFIED REPLAY PLAYER (Scrubber + Speed + Thought Stream + Eval Chart)
 * ========================================================================== */

export function ArenaReplayPlayer({ replay }: { replay: ArenaReplay }) {
  const toast = useToast();
  const totalFrames = Math.max(1, replay.frames.length);
  const maxStep = totalFrames - 1;
  const [floatStep, setFloatStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(replay.game_slug === "soccer" ? 1 : 1);
  const [showNumbers, setShowNumbers] = useState(true);
  const lastTsRef = useRef<number | null>(null);

  const baseFps = replay.game_slug === "soccer" ? 10 : replay.game_slug === "snake" ? 7 : 2.2;

  useEffect(() => {
    if (!playing) {
      lastTsRef.current = null;
      return;
    }
    let raf = 0;
    const tick = (now: number) => {
      if (lastTsRef.current === null) lastTsRef.current = now;
      const dt = Math.min(0.1, (now - lastTsRef.current) / 1000);
      lastTsRef.current = now;
      setFloatStep((prev) => {
        const next = prev + dt * baseFps * speed;
        if (next >= maxStep) {
          setPlaying(false);
          return maxStep;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [baseFps, maxStep, playing, speed]);

  const stepIndex = Math.round(floatStep);
  const curFrame = useMemo(() => replay.frames[Math.max(0, Math.min(stepIndex, maxStep))] || {}, [replay.frames, stepIndex, maxStep]);

  const liveScore: [number | string, number | string] = useMemo(() => {
    if (replay.game_slug === "soccer" && Array.isArray(curFrame.s) && curFrame.s.length === 2) {
      return [Number(curFrame.s[0]), Number(curFrame.s[1])];
    }
    if (replay.game_slug === "snake" && Array.isArray(curFrame.s1) && Array.isArray(curFrame.s2)) {
      return [curFrame.s1.length, curFrame.s2.length];
    }
    if (stepIndex >= maxStep) {
      return [replay.p1_score, replay.p2_score];
    }
    return ["—", "—"];
  }, [curFrame, maxStep, replay.game_slug, replay.p1_score, replay.p2_score, stepIndex]);

  // Extract thoughts & eval chart series
  const evalSeries = useMemo(() => {
    const pts: { step: number; p1: number }[] = [];
    replay.frames.forEach((f, idx) => {
      const m = f.meta as Record<string, unknown> | undefined;
      if (!m) return;
      if (replay.game_slug === "gomoku" && typeof m.eval === "number") {
        const mover = Number(f.player || 1);
        pts.push({ step: idx, p1: mover === 1 ? m.eval : 1 - m.eval });
      } else {
        const m1 = m["1"] as { eval?: number } | undefined;
        if (m1 && typeof m1.eval === "number") {
          pts.push({ step: idx, p1: m1.eval });
        }
      }
    });
    return pts;
  }, [replay.frames, replay.game_slug]);

  const activeThoughts = useMemo(() => {
    const out: { side: 1 | 2; label: string; thought?: string; ms?: number; evalProb?: number }[] = [];
    const m = curFrame.meta as Record<string, unknown> | undefined;
    if (!m) return out;
    if (replay.game_slug === "gomoku") {
      const mover = (curFrame.player === 2 ? 2 : 1) as 1 | 2;
      out.push({
        side: mover,
        label: mover === 1 ? `黑方 · ${replay.p1.name}` : `白方 · ${replay.p2.name}`,
        thought: typeof m.thought === "string" ? m.thought : undefined,
        ms: typeof m.ms === "number" ? m.ms : undefined,
        evalProb: typeof m.eval === "number" ? m.eval : undefined,
      });
    } else {
      for (const pid of [1, 2] as const) {
        const pm = m[String(pid)] as { thought?: string; ms?: number; eval?: number } | undefined;
        if (pm) {
          out.push({
            side: pid,
            label: pid === 1 ? `P1 · ${replay.p1.name}` : `P2 · ${replay.p2.name}`,
            thought: pm.thought,
            ms: pm.ms,
            evalProb: pm.eval,
          });
        }
      }
    }
    return out;
  }, [curFrame, replay.game_slug, replay.p1.name, replay.p2.name]);

  const copyShareUrl = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("回放链接已复制，可直接分享到社团群！");
    } catch {
      toast.error("复制失败，请手动复制地址栏链接");
    }
  }, [toast]);

  const d1 = formatDelta(replay.p1.rating_before, replay.p1.rating_after);
  const d2 = formatDelta(replay.p2.rating_before, replay.p2.rating_after);

  return (
    <div className="arena-player-shell">
      <div className="arena-stage-card">
        <div className="arena-scoreboard">
          <div className="arena-sb-side">
            <div>
              <span
                className="arena-sb-dot"
                style={{
                  background:
                    replay.game_slug === "gomoku"
                      ? "#181816"
                      : replay.game_slug === "snake"
                      ? "#0891b2"
                      : "#2563eb",
                }}
              />
              <strong>{replay.p1.name}</strong>
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: "var(--copy-2xs)" }}>
              <span className={`arena-tag tag-${replay.p1.tag}`}>{TAG_LABELS[replay.p1.tag] ?? replay.p1.tag}</span>
              <span>{Math.round(replay.p1.rating_before)}</span>
              {d1 && d1 !== "±0" && (
                <span className={d1.startsWith("+") ? "arena-delta-pos" : "arena-delta-neg"}>{d1}</span>
              )}
            </div>
          </div>

          <div className="arena-sb-center">
            <strong>
              {liveScore[0]} : {liveScore[1]}
            </strong>
            <span>
              第 {stepIndex} / {maxStep} 步
            </span>
          </div>

          <div className="arena-sb-side right">
            <div>
              <strong>{replay.p2.name}</strong>
              <span
                className="arena-sb-dot"
                style={{
                  marginLeft: 6,
                  marginRight: 0,
                  background: replay.game_slug === "gomoku" ? "#d6d3c8" : "#dc2626",
                  border: "1px solid #888",
                }}
              />
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: "var(--copy-2xs)" }}>
              {d2 && d2 !== "±0" && (
                <span className={d2.startsWith("+") ? "arena-delta-pos" : "arena-delta-neg"}>{d2}</span>
              )}
              <span>{Math.round(replay.p2.rating_before)}</span>
              <span className={`arena-tag tag-${replay.p2.tag}`}>{TAG_LABELS[replay.p2.tag] ?? replay.p2.tag}</span>
            </div>
          </div>
        </div>

        <div className="arena-canvas-frame">
          {replay.game_slug === "gomoku" && (
            <GomokuBoardCanvas
              frames={replay.frames as unknown as GomokuFrame[]}
              stepIndex={stepIndex}
              showNumbers={showNumbers}
              size={580}
            />
          )}
          {replay.game_slug === "soccer" && (
            <SoccerFieldCanvas
              frames={replay.frames as unknown as SoccerFrame[]}
              floatStep={floatStep}
              width={760}
            />
          )}
          {replay.game_slug === "snake" && (
            <SnakeGridCanvas
              frames={replay.frames as unknown as SnakeFrame[]}
              stepIndex={stepIndex}
              size={560}
            />
          )}
        </div>

        <div className="arena-controls">
          <button
            className="primary-button"
            style={{ minHeight: 36, padding: "6px 14px" }}
            onClick={() => {
              if (floatStep >= maxStep) setFloatStep(0);
              setPlaying((p) => !p);
            }}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
            {playing ? "暂停" : "播放"}
          </button>
          <button
            className="icon-button"
            title="重头播放"
            onClick={() => {
              setFloatStep(0);
              setPlaying(true);
            }}
          >
            <RotateCcw size={15} />
          </button>
          <button
            className="icon-button"
            title="上一帧"
            onClick={() => {
              setPlaying(false);
              setFloatStep((s) => Math.max(0, Math.floor(s) - 1));
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            className="icon-button"
            title="下一帧"
            onClick={() => {
              setPlaying(false);
              setFloatStep((s) => Math.min(maxStep, Math.floor(s) + 1));
            }}
          >
            <ChevronRight size={16} />
          </button>

          <input
            type="range"
            className="arena-scrubber"
            min={0}
            max={maxStep}
            step={1}
            value={stepIndex}
            onChange={(e) => {
              setPlaying(false);
              setFloatStep(Number(e.target.value));
            }}
            aria-label="对局进度"
          />

          <div className="arena-speed-group" aria-label="播放倍速">
            {[0.5, 1, 2, 4].map((sp) => (
              <button key={sp} aria-pressed={speed === sp} onClick={() => setSpeed(sp)}>
                {sp}x
              </button>
            ))}
          </div>

          {replay.game_slug === "gomoku" && (
            <button
              className="icon-button"
              aria-pressed={showNumbers} title="切换显示手数序号"
              onClick={() => setShowNumbers((v) => !v)}
            >
              <Hash size={15} />
            </button>
          )}
          <button className="icon-button" title="复制回放分享链接" onClick={() => void copyShareUrl()}>
            <Share2 size={15} />
          </button>
        </div>
      </div>

      <aside className="arena-insight-panel">
        <div>
          <h4>终局判定</h4>
          <p style={{ margin: "10px 0 0", fontSize: "var(--copy-sm)", color: "var(--ink-2)" }}>
            {replay.termination_reason}
          </p>
        </div>

        <div>
          <h4>模型决策</h4>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
            {activeThoughts.length ? (
              activeThoughts.map((item) => (
                <div key={item.side} className={`arena-thought-box p${item.side}`}>
                  <div className="arena-thought-label">
                    <strong>{item.label}</strong>
                    <span>
                      {item.ms !== undefined ? `${item.ms}ms` : ""}
                      {item.evalProb !== undefined ? ` · 胜率 ${Math.round(item.evalProb * 100)}%` : ""}
                    </span>
                  </div>
                  <div>{item.thought || "（本步未附带文字思考日志）"}</div>
                </div>
              ))
            ) : (
              <p style={{ margin: 0, fontSize: "var(--copy-xs)", color: "var(--muted)" }}>
                播放或拖动进度条，查看模型在这一步给出的决策说明与胜率估计。
              </p>
            )}
          </div>
        </div>

        {evalSeries.length >= 2 && (
          <div>
            <h4>P1 胜率估计</h4>
            <svg className="arena-eval-chart" viewBox="0 0 260 88" preserveAspectRatio="none" style={{ marginTop: 10 }}>
              <line x1="0" y1="44" x2="260" y2="44" stroke="var(--line-dark)" strokeDasharray="3 3" strokeWidth="1" />
              <polyline
                fill="none"
                stroke="var(--coral)"
                strokeWidth="2"
                points={evalSeries
                  .map((pt) => {
                    const x = (pt.step / Math.max(1, maxStep)) * 260;
                    const y = 84 - Math.max(0, Math.min(1, pt.p1)) * 80;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(" ")}
              />
              <line
                x1={(stepIndex / Math.max(1, maxStep)) * 260}
                y1="0"
                x2={(stepIndex / Math.max(1, maxStep)) * 260}
                y2="88"
                stroke="var(--ink)"
                strokeWidth="1"
              />
            </svg>
          </div>
        )}

        <button className="outline-button" onClick={() => void copyShareUrl()} style={{ justifyContent: "center" }}>
          <Copy size={14} /> 复制对局回放链接
        </button>
      </aside>
    </div>
  );
}

/* ============================================================================
 * 5. LIGHTWEIGHT ANIMATED CARD PREVIEW FOR LOBBY CARDS
 * ========================================================================== */

export function MiniGamePreview({ slug }: { slug: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;
    const W = 420;
    const H = 260;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const gomokuMoves: [number, number, number][] = [
      [7, 7, 1], [6, 6, 2], [7, 8, 1], [7, 6, 2], [8, 7, 1],
      [6, 7, 2], [9, 6, 1], [5, 7, 2], [6, 9, 1], [8, 6, 2],
      [7, 9, 1], [7, 10, 2], [8, 8, 1], [9, 9, 2], [6, 8, 1],
    ];

    const render = (now: number) => {
      const t = now * 0.001;
      if (slug === "soccer") {
        ctx.fillStyle = "#1a4228";
        ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = i % 2 === 0 ? "#24663a" : "#205c34";
          ctx.fillRect(16 + i * ((W - 32) / 8), 14, (W - 32) / 8 + 1, H - 28);
        }
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(16, 14, W - 32, H - 28);
        ctx.beginPath(); ctx.moveTo(W / 2, 14); ctx.lineTo(W / 2, H - 14); ctx.stroke();
        ctx.beginPath(); ctx.arc(W / 2, H / 2, 34, 0, Math.PI * 2); ctx.stroke();

        const bx = W * 0.5 + Math.sin(t * 1.6) * 125;
        const by = H * 0.5 + Math.cos(t * 2.1) * 68;
        const players = [
          { x: bx - 42 + Math.cos(t) * 14, y: by - 12, c: "#2563eb" },
          { x: 92 + Math.sin(t * 0.9) * 20, y: H * 0.5 + Math.sin(t * 1.4) * 32, c: "#2563eb" },
          { x: bx + 42 - Math.sin(t) * 12, y: by + 16, c: "#dc2626" },
          { x: W - 92 + Math.cos(t * 0.8) * 18, y: H * 0.5 - Math.cos(t * 1.2) * 34, c: "#dc2626" },
        ];
        for (const p of players) {
          ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
          ctx.fillStyle = p.c; ctx.fill();
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = "#fff"; ctx.fill();
      } else if (slug === "gomoku") {
        ctx.fillStyle = "#dec28b";
        ctx.fillRect(0, 0, W, H);
        const cell = 24;
        const ox = W / 2 - 7 * cell;
        const oy = H / 2 - 7 * cell;
        ctx.strokeStyle = "rgba(62,43,21,0.55)";
        ctx.lineWidth = 1;
        for (let i = 0; i < 15; i++) {
          ctx.beginPath(); ctx.moveTo(ox, oy + i * cell); ctx.lineTo(ox + 14 * cell, oy + i * cell); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(ox + i * cell, oy); ctx.lineTo(ox + i * cell, oy + 14 * cell); ctx.stroke();
        }
        const visible = Math.floor((t * 1.8) % (gomokuMoves.length + 3));
        for (let i = 0; i < Math.min(visible, gomokuMoves.length); i++) {
          const [r, c, who] = gomokuMoves[i];
          ctx.beginPath();
          ctx.arc(ox + c * cell, oy + r * cell, 9.5, 0, Math.PI * 2);
          ctx.fillStyle = who === 1 ? "#1a1a17" : "#f9f8f3";
          ctx.fill();
          ctx.strokeStyle = who === 1 ? "#000" : "#999";
          ctx.stroke();
          if (i === Math.min(visible, gomokuMoves.length) - 1) {
            ctx.beginPath();
            ctx.arc(ox + c * cell, oy + r * cell, 3, 0, Math.PI * 2);
            ctx.fillStyle = "#bd3826";
            ctx.fill();
          }
        }
      } else {
        ctx.fillStyle = "#121615";
        ctx.fillRect(0, 0, W, H);
        const cell = 20;
        ctx.strokeStyle = "#1f2623";
        for (let x = 0; x < W; x += cell) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y < H; y += cell) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        // Two animated snakes looping smoothly
        const drawLoop = (phase: number, headC: string, bodyC: string) => {
          for (let i = 7; i >= 0; i--) {
            const p = t * 2.2 - i * 0.25 + phase;
            const x = W * 0.5 + Math.cos(p) * 110;
            const y = H * 0.5 + Math.sin(p * 1.5) * 70;
            ctx.fillStyle = i === 0 ? headC : bodyC;
            ctx.fillRect(x - 7, y - 7, 14, 14);
          }
        };
        drawLoop(0, "#22d3ee", "#0891b2");
        drawLoop(Math.PI, "#f87171", "#dc2626");
        ctx.beginPath(); ctx.arc(W * 0.5, H * 0.5, 6, 0, Math.PI * 2);
        ctx.fillStyle = "#f59e0b"; ctx.fill();
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [slug]);

  return <canvas ref={canvasRef} />;
}
