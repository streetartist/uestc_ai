import Image from "next/image";
import type { ClubSticker, MascotMood } from "@/app/lib/mascot";

export type { MascotMood } from "@/app/lib/mascot";
const captionless = new Set<MascotMood>(["loading", "empty", "uploading", "saved", "fixing"]);

type Pose = { mood: MascotMood; extra?: never } | { extra: ClubSticker; mood?: never };

export function StatusMascot({ mood, extra, size = "page", still = false }: Pose & {
  size?: "page" | "compact";
  still?: boolean;
}) {
  const sticker = extra !== undefined || !captionless.has(mood);
  const base = extra ? `/mascot/extras/${extra}` : `/mascot/${mood}`;
  return (
    <picture className={`status-mascot status-mascot--${size}`} data-sticker={sticker} data-extra={extra}>
      <source media="(prefers-reduced-motion: reduce)" srcSet={`${base}-still.webp`} />
      <Image src={`${base}${still ? "-still" : ""}.webp`} alt=""
        width={sticker ? 300 : 256} height={sticker ? 300 : 232} unoptimized />
    </picture>
  );
}
