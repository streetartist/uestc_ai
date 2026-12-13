import { LabShell } from "@/app/home/LabShell";
import "./about.css";

type AboutShellProps = {
  title: string;
  introduction: string[];
  children: React.ReactNode;
};

export function AboutShell({ title, introduction, children }: AboutShellProps) {
  return <LabShell>
    <div className="lab-wrap lab-about">
      <header className="about-intro">
        <span>UESTC AI</span>
        <h1>{title}</h1>
        <p>{introduction.map(phrase => <span key={phrase}>{phrase}</span>)}</p>
      </header>
      {children}
    </div>
  </LabShell>;
}
