"use client";

import { FormEvent, useState } from "react";
import { AdminTabs } from "@/app/components/AdminTabs";
import { AppShell } from "@/app/components/AppShell";
import { useSession } from "@/app/components/SessionProvider";
import { useApiResource } from "@/app/lib/useApiResource";
import { api, formatApiError, jsonBody } from "@/app/lib/api";
import { FieldError, PageLoading } from "@/app/components/ui";
import type { Competition } from "@/app/lib/domain";

type PoolAccount = { id: string; username: string; enabled: boolean; status: string; team_name: string | null; revealed_at: string | null };
type ReallocationPlan = { token: string; waiting_count: number; unfulfilled_count: number; assignments: { account_id: string; username: string; from_team_name: string | null; to_team_name: string }[] };

export default function AutoDLAccountsPage() {
  const { user, loading } = useSession();
  const resource = useApiResource<PoolAccount[]>(user?.role === "admin" ? "/benefits/manage/autodl" : null);
  const competitions = useApiResource<Competition[]>(user?.role === "admin" ? "/competitions?status=published" : null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<ReallocationPlan | null>(null);
  const [notice, setNotice] = useState("");
  const competition = competitions.data?.find(c => c.slug === "wujie-cup-2026");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    setBusy(true); setError("");
    try {
      await api("/benefits/manage/autodl", { method: "POST", ...jsonBody({ competition_id: competition?.id,
        username: String(data.get("username") || ""), password: String(data.get("password") || ""), notes: String(data.get("notes") || "") }) });
      form.reset(); setPlan(null); await resource.reload();
    } catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  async function toggle(account: PoolAccount) {
    setBusy(true); setError("");
    try { await api(`/benefits/manage/autodl/${account.id}`, { method: "PATCH", ...jsonBody({ enabled: !account.enabled }) }); setPlan(null); await resource.reload(); }
    catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  async function preview() {
    if (!competition) return;
    setBusy(true); setError(""); setNotice(""); setPlan(null);
    try { setPlan(await api<ReallocationPlan>(`/benefits/manage/autodl/reallocation-preview?competition_id=${competition.id}`, { cache: "no-store" })); }
    catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  async function reallocate() {
    if (!competition || !plan) return;
    setBusy(true); setError("");
    try {
      const result = await api<{ assigned: number; reassigned: number }>("/benefits/manage/autodl/reallocate", { method: "POST", ...jsonBody({ competition_id: competition.id, token: plan.token }) });
      setNotice(`已为 ${result.assigned} 支队伍分配 AutoDL 账号，其中 ${result.reassigned} 个从旧队伍未查看账号中转分配。`);
      setPlan(null); await resource.reload();
    } catch (e) { setError(formatApiError(e)); setPlan(null); await resource.reload(); }
    finally { setBusy(false); }
  }
  return <AppShell title="系统管理" eyebrow="ADMINISTRATION">
    {loading ? <PageLoading /> : user?.role !== "admin" ? <p>仅管理员可管理子账号。</p> : <>
      <AdminTabs />
      <div className="autodl-management">
      <div className="autodl-intro">
        <h2>AutoDL 子账号管理</h2>
        <p>每个子账号额度为 100 元。队伍主动查询时优先领取，已查看或已暂停的账号不会自动转分配。</p>
      </div>
      <FieldError>{error || resource.error || competitions.error}</FieldError>
      {notice && <p role="status">{notice}</p>}
      <section className="form-panel">
        <header className="section-header"><h3>后台分配规则</h3><button className="outline-button" disabled={busy || !competition} onClick={() => void preview()}>{busy ? "正在处理…" : "预览后台分配"}</button></header>
        <p>主动查询不受报名先后限制。后台分配优先使用空闲账号，再从最晚报名的队伍开始调出未查看的账号。原队伍保留报名资格，等待补充账号。</p>
        {plan && <><p>当前有 {plan.waiting_count} 支符合条件的队伍等待账号，本次后台可分配 {plan.assignments.length} 个。队员主动查询领取时，优先使用可用的未查看账号。</p>
          {plan.assignments.length ? <><div className="ai-table-wrap"><table className="ai-table"><thead><tr><th>AutoDL 账号</th><th>原队伍</th><th>新队伍</th><th>分配方式</th></tr></thead><tbody>{plan.assignments.map(row => <tr key={row.account_id}><td>{row.username}</td><td>{row.from_team_name || "空闲库存"}</td><td>{row.to_team_name}</td><td>{row.from_team_name ? "从未查看 · 转分配" : "空闲账号 · 首次分配"}</td></tr>)}</tbody></table></div>
            <p>执行后，转出账号的原队伍将失去该账号的归属。此操作仅调整官网账号归属，不会充值或启动 AutoDL 实例。</p><button className="primary-button" disabled={busy} onClick={() => void reallocate()}>{busy ? "正在分配…" : `确认分配 ${plan.assignments.length} 个 AutoDL 账号`}</button></> : <p>当前没有可执行的后台分配；等待队伍仍可在工作台点击“查询并领取账号”，优先领取未查看账号。已查看和暂停的账号继续保留。</p>}</>}
      </section>
      <form className="form-panel" onSubmit={save}>
        <header><h3>加入待分配账号</h3><p>{competition?.name || (competitions.loading ? "正在读取赛事…" : "暂无适用赛事")}</p></header>
        <div className="form-grid"><label className="form-field"><span>AutoDL 子账号</span><input name="username" required maxLength={200} autoComplete="off" /></label>
          <label className="form-field"><span>密码</span><input name="password" type="password" required maxLength={512} autoComplete="new-password" /></label></div>
        <label className="form-field"><span>给队伍的使用说明（可选）</span><textarea name="notes" maxLength={4000} /></label>
        <button className="primary-button" disabled={busy || !competition}>保存并自动分配</button>
      </form>
      <section className="content-section"><header className="section-header"><h2>子账号列表</h2><button className="outline-button" disabled={busy} onClick={() => { setPlan(null); void resource.reload(); }}>刷新</button></header>
        <div className="ai-table-wrap"><table className="ai-table"><thead><tr><th>账号</th><th>队伍</th><th>状态</th><th>首次查看</th><th>操作</th></tr></thead><tbody>{resource.data?.map(a => <tr key={a.id}>
          <td>{a.username}</td><td>{a.team_name || "待分配"}</td><td>{!a.enabled ? "已暂停查看" : a.status === "viewed" ? "已查看，需人工处理" : a.status === "assigned" ? "已分配，未查看" : "可分配"}</td>
          <td>{a.revealed_at ? new Date(a.revealed_at).toLocaleString("zh-CN") : "—"}</td><td><button className="text-button" disabled={busy} onClick={() => void toggle(a)}>{a.enabled ? "暂停查看" : "恢复查看"}</button></td>
        </tr>)}</tbody></table></div><p>暂停查看只关闭官网凭据入口，不会停用 AutoDL 外部账号。已查看队伍需由赛事负责人核实后在 AutoDL 侧处理。</p>
      </section>
      </div>
    </>}
  </AppShell>;
}
