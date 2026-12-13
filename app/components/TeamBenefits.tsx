"use client";

import { useEffect, useState } from "react";
import { api, formatApiError } from "@/app/lib/api";
import { ConfirmDialog } from "@/app/components/ConfirmDialog";
import { API_PLATFORM_URL } from "@/app/lib/links";

export type TeamBenefit = { id: string; kind: "api" | "autodl"; status: string; owner_id: string; revealed: boolean; message: string };

export function TeamBenefits({ teamId, initial, reload }: { teamId: string; initial: TeamBenefit[]; reload: () => unknown }) {
  const benefits = initial;
  const [credentials, setCredentials] = useState<{ username: string; password: string; notes: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!initial.length) return;
    let mounted = true;
    void api<TeamBenefit[]>(`/teams/${teamId}/benefits/sync`, { method: "POST" })
      .then(() => { if (mounted) void reload(); }).catch(() => {});
    return () => { mounted = false; };
    // The server worker retries pending delivery too; do not poll paid grants.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId]);

  async function reveal() {
    setBusy(true); setError(""); setCredentials(null);
    try {
      setCredentials(await api(`/teams/${teamId}/benefits/autodl/credentials`, { method: "POST", cache: "no-store" }));
      setConfirm(false); void reload();
    } catch (e) { setError(formatApiError(e)); }
    finally { setBusy(false); }
  }
  if (!benefits.length) return null;
  return <div className="team-benefits">{benefits.filter(b => b.status !== "revoked").map(b => <div className="team-benefit" key={b.id}>
    <strong>{b.kind === "api" ? "赛事 API 额度 · 15 美元" : "AutoDL 子账号"}</strong>
    <p>{b.kind === "api" ? "发放至建队人的 API 平台账号。未使用可随解散撤销；使用后解散需联系管理员。" : "本队共用一个子账号。查看后不能自助解散队伍，需联系赛事负责人。"}</p>
    <span>{b.message || (b.status === "active" ? "已发放" : b.status === "used" ? "已使用" : "正在等待发放")}</span>
    {b.kind === "api" && ["active", "used"].includes(b.status) && <a className="text-button" href={API_PLATFORM_URL}>前往 API 平台</a>}
    {b.kind === "autodl" && ["active", "pending"].includes(b.status) && <button type="button" className="outline-button" disabled={busy} onClick={() => { setError(""); setConfirm(true); }}>{b.status === "pending" ? "查询并领取账号" : "查看账号"}</button>}
    {b.kind === "autodl" && credentials && <dl><dt>账号</dt><dd>{credentials.username}</dd><dt>密码</dt><dd>{credentials.password}</dd>{credentials.notes && <><dt>使用说明</dt><dd>{credentials.notes}</dd></>}</dl>}
  </div>)}<ConfirmDialog open={confirm} title="查询 AutoDL 子账号" description="确认查询时，本队优先领取空闲或其他队伍从未查看的账号。成功后账号受保护，本队将不能自行取消报名或解散；需要解散时请联系赛事负责人。" confirmLabel="确认查询" busyLabel="正在查询" busy={busy} error={error} onConfirm={() => void reveal()} onCancel={() => setConfirm(false)} /></div>;
}
