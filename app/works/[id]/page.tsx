"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { PencilLine } from "lucide-react";
import { AppShell } from "@/app/components/AppShell";
import { FinalEvaluationStatus } from "@/app/components/FinalEvaluationStatus";
import { EvaluationMetrics } from "@/app/components/EvaluationMetrics";
import { useSession } from "@/app/components/SessionProvider";
import { PageError, PageLoading } from "@/app/components/ui";
import type { PublicWork } from "@/app/lib/domain";
import { useApiResource } from "@/app/lib/useApiResource";
import { WorkDetail } from "../WorkDetail";

export default function WorkPage() {
  const params = useParams<{ id: string }>();
  const { user } = useSession();
  const resource = params.id ? `/works/${params.id}` : null;
  const { data, loading, error, reload } = useApiResource<PublicWork>(resource);
  useEffect(() => {
    if (data?.evaluation?.status !== "queued" && data?.evaluation?.status !== "running" && data?.final_evaluation_status !== "queued" && data?.final_evaluation_status !== "running") return;
    const timer = window.setInterval(() => {
      void reload();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [data?.evaluation?.status, data?.final_evaluation_status, reload]);
  const canEdit = Boolean(user && data?.team_members.some((member) => member.id === user.id));

  return <AppShell variant="detail" title={data?.title ?? "作品"}
    back={{ href: "/works", label: "返回作品档案" }}
    actions={canEdit && data && <Link className="primary-button" href={`/submit/${data.problem_slug}?submission=${data.id}`}>
      <PencilLine size={15} />继续编辑
    </Link>}>
    {loading ? <PageLoading /> : error || !data || !data.version
      ? <PageError message={error || "作品不存在，或你没有查看权限。"} retry={reload} />
      : <WorkDetail work={data} />}
    {!loading && !error && data?.view !== "public" && data?.final_evaluation_required &&
      <FinalEvaluationStatus status={data.final_evaluation_status} />}
    {!loading && !error && data?.public_metrics && <section className="evaluation-results" aria-label="公开指标">
      <header><strong>公开指标</strong></header>
      <dl>{Object.entries(data.public_metrics.metrics).map(([key, value]) => {
        const definition = data.public_metrics?.definitions.find(item => item.key === key);
        return <div key={key}>
          <dt>{definition?.label ?? key}</dt>
          <dd>{value.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}{definition?.unit && <small> {definition.unit}</small>}</dd>
        </div>;
      })}</dl>
    </section>}
    {!loading && !error && data?.evaluation && <EvaluationMetrics config={data.evaluation_config} run={data.evaluation} />}
  </AppShell>;
}
