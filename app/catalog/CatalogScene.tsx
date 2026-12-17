import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { StatusMascot } from "@/app/components/StatusMascot";
import { clubStickers, type ClubSticker, type MascotMood } from "@/app/lib/mascot";
import "./scenes.css";

const scenes = {
  ranking: ["ranking", "result", "training", "break"],
  works: ["insight", "debug", "team", "publish"],
  competition: ["team", "training", "debug", "ranking"],
  community: ["publish", "insight", "break", "team"],
} as const satisfies Record<string, readonly ClubSticker[]>;

function SceneArt({ scene }: { scene: keyof typeof scenes }) {
  const [index, setIndex] = useState(0);
  const variants = scenes[scene];
  const extra = variants[index];
  const turn = (by: number) => setIndex(current => (current + by + variants.length) % variants.length);
  return <div className="scene-art">
    <div className="scene-display">
      <span className="scene-orbit" aria-hidden="true" />
      <StatusMascot key={extra} extra={extra} />
    </div>
    <div className="scene-controls">
      <button type="button" aria-label="上一个表情" onClick={() => turn(-1)}><ChevronLeft size={16} /></button>
      <Link href={`/preview/mascot?extra=${extra}`} aria-live="polite">
        AI 娘 · {clubStickers[extra].name}<ArrowUpRight size={14} aria-hidden="true" />
      </Link>
      <button type="button" aria-label="下一个表情" onClick={() => turn(1)}><ChevronRight size={16} /></button>
    </div>
  </div>;
}

export function CatalogScene({ scene, title, children, primary, secondary }: {
  scene: keyof typeof scenes;
  title: string;
  children: ReactNode;
  primary: [href: string, label: string];
  secondary: [href: string, label: string];
}) {
  return <section className="catalog-scene" data-scene={scene}>
    <SceneArt key={scene} scene={scene} />
    <div className="scene-copy">
      <h2>{title}</h2>
      <p>{children}</p>
      <div className="lab-event-actions">
        <Link className="lab-event-action" href={primary[0]}>{primary[1]}<ArrowUpRight size={15} aria-hidden="true" /></Link>
        <Link href={secondary[0]}>{secondary[1]}<ChevronRight size={15} aria-hidden="true" /></Link>
      </div>
    </div>
  </section>;
}

type Question = { question: string; answer: ReactNode; mood: MascotMood };

export function CatalogGuide({ id, title, initial, questions }: {
  id: string; title: string; initial: MascotMood; questions: Question[];
}) {
  const [open, setOpen] = useState<number | null>(null);
  const mood = open === null ? initial : questions[open].mood;
  return <section className="catalog-guide" id={id} aria-labelledby={id + "-title"}>
    <div>
      <h2 id={id + "-title"}>{title}</h2>
      <StatusMascot key={mood} mood={mood} />
    </div>
    <div>
      {questions.map(({ question, answer }, i) => <div className="guide-item" key={question}>
        <h3>
          <button type="button" aria-expanded={open === i} aria-controls={id + "-" + i}
            onClick={() => setOpen(open === i ? null : i)}>
            {question}<Plus size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </h3>
        <div id={id + "-" + i} className="guide-answer" hidden={open !== i}>{answer}</div>
      </div>)}
    </div>
  </section>;
}
