import Image from "next/image";

export function ClubWordmark({ priority = false }: { priority?: boolean }) {
  return <>
    <Image src="/visuals/ai-club-logo.png" alt="AI 娘" width={36} height={36} unoptimized priority={priority} />
    UESTC AI
  </>;
}
