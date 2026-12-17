import { Flag, UsersRound } from "lucide-react";
import { formatBeijing } from "@/app/lib/time";
import { CompetitionFacts, type CompetitionFactsData } from "@/app/components/CompetitionFacts";

function PublicDate({ value }: { value?: string | null }) {
  return value ? <time dateTime={value} title={formatBeijing(value, { year: "numeric", month: "long", day: "numeric" })}>
    {formatBeijing(value, { month: "2-digit", day: "2-digit" })}
  </time> : <>待公布</>;
}

export function CompetitionDates({ competition }: { competition: CompetitionFactsData }) {
  return <div className="competition-timebar" aria-label="关键日期">
    <div className="competition-time-main competition-date-item"><Flag size={20} aria-hidden="true" /><div className="competition-date-copy">
      <span>赛事结束</span>
      <strong data-pending={!competition.ends_at || undefined}><PublicDate value={competition.ends_at} /></strong>
    </div></div>
    <div className="competition-registration competition-date-item"><UsersRound size={20} aria-hidden="true" /><div className="competition-date-copy">
      <CompetitionFacts competition={competition} className="competition-facts-list" showDates={false} />
    </div></div>
  </div>;
}
