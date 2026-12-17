import { Pause, Play } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { examples, forward, nextExample, weights } from "./network";

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribe(change: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}

const labels = ["输入", "隐藏层 1", "隐藏层 2", "输出"];
const y = (i: number, size: number) => 60 + (i - (size - 1) / 2) * 40;

function Connections({ layers }: { layers: number[][] }) {
  return <svg viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true">
    {weights.map((matrix, layer) => (
      <g key={layer}>
        {matrix.map((row, to) => row.map((_, from) => {
          const start = y(from, row.length);
          const end = y(to, matrix.length);
          const d = `M${layer * 100} ${start} l100 ${end - start}`;
          return <g key={`${from}-${to}`} data-active={layers[layer][from] !== 0}>
            <path d={d} />
            {layers[layer][from] !== 0 && <path className="dnn-signal" pathLength="100" d={d} />}
          </g>;
        }))}
      </g>
    ))}
  </svg>;
}

export function NetworkDisplay() {
  const screen = useRef<HTMLElement>(null);
  const [bits, setBits] = useState(examples[0]);
  const [auto, setAuto] = useState<boolean>();
  const reduced = useSyncExternalStore(subscribe, () => window.matchMedia(motionQuery).matches, () => false);
  const running = auto ?? !reduced;
  const layers = forward(bits);
  const toggle = (index: number) => {
    setAuto(false);
    setBits((current) => current ^ (1 << (2 - index)));
  };

  useEffect(() => {
    if (!screen.current || !running) return;
    let visible = false;
    let timer: number;
    const update = () => {
      window.clearInterval(timer);
      if (visible && !document.hidden) timer = window.setInterval(() => setBits(nextExample), 3600);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(screen.current);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [running]);

  return <section ref={screen} className="dnn-screen" aria-label="全连接神经网络演示">
    <span key={bits} className="dnn-touch" aria-hidden="true" />
    <div className="dnn-map">
      <Connections key={bits} layers={layers} />
      <span className="dnn-label dnn-compact">隐藏层</span>
      {layers.map((layer, col) => (
        <div key={col} className="dnn-column" style={{ left: `${col / 3 * 100}%` }}>
          <span className="dnn-label">{labels[col]}</span>
          {layer.map((value, row) => {
            const position = { top: `${y(row, layer.length) / 120 * 100}%` };
            return col === 0 ?
              <button key={row} type="button" className="dnn-node dnn-input" style={position}
                aria-label={`输入 ${row + 1}，当前为 ${value}，点击切换`} title="点击切换 0 和 1"
                onClick={() => toggle(row)}><span data-lit={value > 0}>{value}</span></button> :
              <span key={row} className={col === 3 ? "dnn-node dnn-output" : "dnn-node dnn-hidden"} style={position}
                title={`${labels[col]} · 节点 ${row + 1} = ${value}`}>
                <span key={bits} data-lit={value > 0} style={{ "--activity": value / (col === 1 ? 3 : 5) } as CSSProperties}>{value}</span>
              </span>;
          })}
        </div>
      ))}
    </div>
    <div className="dnn-result">
      <span title="全连接神经网络 · 三位异或">DNN</span>
      <output key={bits} aria-live={running ? "off" : "polite"} aria-label="三位异或">{layers[0].join(" ⊕ ")} = {layers[3][0]}</output>
      <button type="button" className="dnn-auto" onClick={() => setAuto(!running)}
        aria-label={running ? "暂停自动演示" : "播放自动演示"} title={running ? "暂停自动演示" : "播放自动演示"}>
        {running ? <Pause size={14} /> : <Play size={14} />}
      </button>
    </div>
  </section>;
}
