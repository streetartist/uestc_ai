import type { Competition } from "@/app/lib/domain";

import { formatBeijing } from "@/app/lib/time";

import { teamSizeLabel, trackLimitLabel } from "@/app/lib/teamRules";



export type CompetitionFactsData = Partial<Pick<Competition, "registration_opens_at" | "registration_closes_at" | "starts_at" | "ends_at" | "config">>;



function FactDate({ value }: { value?: string | null }) {

  return value ? <time dateTime={value}>{formatBeijing(value, { year: "numeric", month: "long", day: "numeric" })}</time> : <>待公布</>;

}



export function CompetitionFacts({ competition, className = "date-grid", showDates = true }: { competition: CompetitionFactsData; className?: string; showDates?: boolean }) {

  return <dl className={className} aria-label={showDates ? "赛事日期与组队规则" : "组队与报名规则"}>

    {showDates && <>

    {competition.registration_opens_at && <div><dt>报名开放</dt><dd><FactDate value={competition.registration_opens_at} /></dd></div>}

    {competition.registration_closes_at && <div><dt>报名截止</dt><dd><FactDate value={competition.registration_closes_at} /></dd></div>}

    {competition.starts_at && <div><dt>比赛开始</dt><dd><FactDate value={competition.starts_at} /></dd></div>}

    {competition.ends_at && <div><dt>比赛结束</dt><dd><FactDate value={competition.ends_at} /></dd></div>}

    </>}

    <div><dt>队伍人数</dt><dd>{teamSizeLabel(competition.config)}</dd></div>

    <div><dt>每队限报</dt><dd>{trackLimitLabel(competition.config)}</dd></div>

  </dl>;

}
