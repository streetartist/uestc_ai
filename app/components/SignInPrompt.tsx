import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LabShell } from "@/app/home/LabShell";
import type { ClubSticker } from "@/app/lib/mascot";
import { StatusMascot } from "./StatusMascot";

export function SignInPrompt({ title, next, sticker, children }: {
  title: string;
  next: string;
  sticker: ClubSticker;
  children: React.ReactNode;
}) {
  return <LabShell pageTitle={title}>
    <div className="lab-wrap site-page site-prompt sign-in-prompt">
      <StatusMascot extra={sticker} />
      <h1>{title}</h1>
      <p>{children}</p>
      <Link className="primary-button" href={`/login?next=${encodeURIComponent(next)}`}>登录或注册<ArrowRight size={16} /></Link>
    </div>
  </LabShell>;
}
