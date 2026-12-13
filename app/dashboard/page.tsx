"use client";

import { PrefetchLink as Link } from "@/app/components/PrefetchLink";
import { UserLink } from "@/app/components/UserLink";
import { FormEvent, useCallback, useMemo, useRef, useState } from "react";
import { ArrowRight, ClipboardCheck, Copy, Plus, ShieldCheck, TicketCheck, Trash2, UserMinus, Users } from "lucide-react";
import { SignInPrompt } from "@/app/components/SignInPrompt";
import { AppShell } from "@/app/components/AppShell";
import { ConfirmDialog } from "@/app/components/ConfirmDialog";
import { TeamBenefits } from "@/app/components/TeamBenefits";
import { useSession } from "@/app/components/SessionProvider";
import { useToast } from "@/app/components/ToastProvider";
import { EmptyState, FieldError, PageLoading, StatusPill } from "@/app/components/ui";
import { api, formatApiError, jsonBody } from "@/app/lib/api";
import { copyText } from "@/app/lib/clipboard";
import type { Competition, Registration, Submission, Team, User } from "@/app/lib/domain";
import { validateForm } from "@/app/lib/formValidation";
import { ruleSummary } from "@/app/lib/teamRules";
import { useApiResource } from "@/app/lib/useApiResource";

const destructiveActions = {
  leave: {
    label: "退出队伍", busyLabel: "正在退出", success: "已退出队伍",
    description: "退出后，你将无法以队员身份查看本队的报名和参赛材料。队伍及其赛道报名会保留。",
    request: (id: string) => api(`/teams/${id}/leave`, { method: "POST" }),
  },
  team: {
    label: "解散队伍", busyLabel: "正在解散", success: "队伍已解散",
    description: "未产生作品的队伍可申请解散，未使用的赛事 API 额度会扣回。已使用额度或查看过 AutoDL 账号时，请联系管理员或赛事负责人。",
    request: (id: string) => api(`/teams/${id}`, { method: "DELETE" }),
  },
  registration: {
    label: "取消报名", busyLabel: "正在取消", success: "报名已取消",
    description: "取消的是该队伍在所选赛道的报名。只有尚未产生作品的报名可以取消。已使用赛事资源时，请联系管理员或赛事负责人。",
    request: (id: string) => api(`/registrations/${id}`, { method: "DELETE" }),
  },
  submission: {
    label: "删除草稿作品", busyLabel: "正在删除", success: "草稿作品已删除",
    description: "只有未送审、未计分的草稿作品可以删除，草稿版本和附件会一并移除。",
    request: (id: string) => api(`/submissions/${id}`, { method: "DELETE" }),
  },
};

type MemberAction = {
  label: string;
  busyLabel: string;
  success: string;
  description: string;
  request: () => Promise<unknown>;
};

type ActionTarget =
  | { kind: keyof typeof destructiveActions; id: string; title: string }
  | { kind: "member"; title: string; action: MemberAction };

export default function DashboardPage() {
  const { user, loading: sessionLoading } = useSession();
  const toast = useToast();
  const teamResource = useApiResource<Team[]>(user ? "/me/teams" : null);
  const registrationResource = useApiResource<Registration[]>(user ? "/me/registrations" : null);
  const submissionResource = useApiResource<Submission[]>(user ? "/me/submissions" : null);
  const competitionResource = useApiResource<Competition[]>(user ? "/competitions?status=published" : null);
  const teams = teamResource.data ?? [];
  const registrations = useMemo(() => registrationResource.data ?? [], [registrationResource.data]);
  const submissions = submissionResource.data ?? [];
  const competitions = competitionResource.data ?? [];
  const [error, setError] = useState("");
  const [teamName, setTeamName] = useState("");
  const [competitionId, setCompetitionId] = useState("");
  const selectedCompetitionId = competitionId || competitionResource.data?.[0]?.id || "";
  const competitionTeam = teams.find((team) => team.competition_id === selectedCompetitionId) ?? null;
  const competitionRules = ruleSummary(competitions.find((item) => item.id === selectedCompetitionId)?.config);
  const rulesExempt = ["admin", "organizer", "editor", "reviewer"].includes(user?.role ?? "");
  const [inviteCode, setInviteCode] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ActionTarget | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [resourceNotice, setResourceNotice] = useState("");
  const [deleting, setDeleting] = useState(false);
  const confirming = useRef(false);
  const selectedAction = deleteTarget?.kind === "member"
    ? deleteTarget.action
    : deleteTarget ? destructiveActions[deleteTarget.kind] : null;

  const { reload: reloadTeams } = teamResource;
  const { reload: reloadRegistrations } = registrationResource;
  const { reload: reloadSubmissions } = submissionResource;
  const { reload: reloadCompetitions } = competitionResource;
  const load = useCallback(() => Promise.all([reloadTeams(), reloadRegistrations(), reloadSubmissions(), reloadCompetitions()]),
    [reloadTeams, reloadRegistrations, reloadSubmissions, reloadCompetitions]);

  const registrationsByTeam = useMemo(() => registrations.reduce<Record<string, Registration[]>>((result, item) => {
    (result[item.team_id] ??= []).push(item); return result;
  }, {}), [registrations]);

  async function createTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const validationError = validateForm(event.currentTarget);
    if (validationError) return;
    try {
      await api("/teams", { method: "POST", ...jsonBody({ competition_id: selectedCompetitionId, name: teamName }) });
      setTeamName(""); await load(); toast.success("队伍已创建，邀请码可发给队友");
    } catch (requestError) { setError(formatApiError(requestError)); }
  }

  async function joinTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const validationError = validateForm(event.currentTarget);
    if (validationError) return;
    try {
      await api("/teams/join", { method: "POST", ...jsonBody({ invite_code: inviteCode }) });
      setInviteCode(""); await load(); toast.success("已加入队伍");
    } catch (requestError) { setError(formatApiError(requestError)); }
  }

  async function remove() {
    if (!deleteTarget || !selectedAction || confirming.current) return;
    confirming.current = true;
    setDeleting(true); setDeleteError("");
    try {
      if (deleteTarget.kind === "member") await deleteTarget.action.request();
      else await destructiveActions[deleteTarget.kind].request(deleteTarget.id);
      setDeleteTarget(null); await load(); toast.success(selectedAction.success);
    } catch (requestError) { setDeleteError(formatApiError(requestError)); }
    finally { confirming.current = false; setDeleting(false); }
  }

  function askMemberAction(team: Team, member: User, kind: "captain" | "remove") {
    const action: MemberAction = kind === "captain" ? {
      label: "转让队长",
      busyLabel: "正在转让",
      success: `已将队长转让给 ${member.name}`,
      description: `${member.name} 将接任队长，你将保留普通队员身份。`,
      request: () => api(`/teams/${team.id}/captain`, { method: "POST", ...jsonBody({ user_id: member.id }) }),
    } : {
      label: "移出队员",
      busyLabel: "正在移出",
      success: `已将 ${member.name} 移出队伍`,
      description: `${member.name} 将失去该队伍的成员权限。队伍及其赛道报名会保留。`,
      request: () => api(`/teams/${team.id}/members/${member.id}`, { method: "DELETE" }),
    };
    setDeleteTarget({ kind: "member", title: `${team.name} / ${member.name}`, action });
  }

  async function copyInviteCode(inviteCode: string) {
    try {
      await copyText(inviteCode);
      toast.success(`邀请码 ${inviteCode} 已复制`);
    } catch {
      toast.error("邀请码复制失败，请手动选择后复制");
    }
  }

  if (sessionLoading) return <AppShell title="工作台" eyebrow="DASHBOARD"><PageLoading label="正在确认账户" /></AppShell>;
  if (!user) return <SignInPrompt title="我的工作台" next="/dashboard" sticker="team">
    登录后即可管理队伍、报名和作品提交记录。
  </SignInPrompt>;

  return (
    <AppShell title={`${user.name}的工作台`} eyebrow="DASHBOARD" actions={<Link className="primary-button compact-button" href="/problems"><Plus size={15} />选择题目</Link>}>
      <div className="page-intro"><p>管理队伍、报名与作品。</p><Link className="outline-button" href={`/people/${user.id}`}>个人主页 · 修改密码 <ArrowRight size={15} /></Link></div>
      <>
        {error && <div className="inline-alert error">{error}</div>}
        <section className="dashboard-section">
          <header className="section-header"><div><span className="eyebrow"><i />TEAMS</span><h2>我的队伍</h2></div><span className="section-note">邀请码用于邀请成员，不要公开发布</span></header>
          {teamResource.loading || registrationResource.loading ? <PageLoading label="正在读取队伍" /> : teamResource.error || registrationResource.error ? <div role="alert">{teamResource.error || registrationResource.error}<button type="button" onClick={() => void load()}>重试</button></div> : teams.length ? <div className="team-list">{teams.map((team) => {
            const isCaptain = team.captain_id === user.id;
            const members = team.members ?? [];
            return <div className="team-entry" key={team.id}>
              <div className="team-row">
                <div className="team-symbol"><Users size={18} /></div>
                <div className="team-main"><strong>{team.name}</strong><span>{isCaptain ? "你是队长" : "你是队员"} · 共 {members.length} 人</span></div>
                <div className="team-registrations">
                  {(registrationsByTeam[team.id] ?? []).map((registration) => (
                    <span className="registration-chip" key={registration.id}>
                      <StatusPill tone="live">{registration.track_name}</StatusPill>
                      <button type="button" className="outline-button team-row-action" aria-label={`取消报名：${team.name} / ${registration.track_name}`} onClick={() => setDeleteTarget({ kind: "registration", id: registration.id, title: `${team.name} / ${registration.track_name}` })}>取消报名</button>
                    </span>
                  ))}
                  {!registrationsByTeam[team.id]?.length && <StatusPill tone="muted">尚未报名</StatusPill>}
                </div>
                <button type="button" className="invite-code" title="复制邀请码" onClick={() => void copyInviteCode(team.invite_code)}><Copy size={13} />{team.invite_code}</button>
              </div>
              <div className="team-members">
                <TeamBenefits teamId={team.id} initial={team.benefits ?? []} reload={reloadTeams} />
                <div className="team-member-list">
                  {members.map((member) => <span className="team-member" key={member.id}>
                    <UserLink id={member.id} name={member.name} />
                    {member.id === team.captain_id && <em className="team-captain">队长</em>}
                    {isCaptain && member.id !== user.id && <span className="team-member-actions">
                      <button type="button" title={`将队长转让给 ${member.name}`} aria-label={`将队长转让给 ${member.name}`} onClick={() => askMemberAction(team, member, "captain")}><ShieldCheck size={13} /></button>
                      <button type="button" title={`将 ${member.name} 移出队伍`} aria-label={`将 ${member.name} 移出队伍`} onClick={() => askMemberAction(team, member, "remove")}><UserMinus size={13} /></button>
                    </span>}
                  </span>)}
                </div>
              </div>
              <div className="team-actions-footer">
                {isCaptain
                  ? <button type="button" className="outline-button team-row-action" aria-label={`解散队伍：${team.name}`} onClick={() => {
                    if (team.benefits?.some(b => b.revealed || b.status === "used")) setResourceNotice("本队已查看 AutoDL 账号或使用赛事 API 额度，请联系管理员或赛事负责人处理解散。");
                    else setDeleteTarget({ kind: "team", id: team.id, title: team.name });
                  }}>解散队伍</button>
                  : <button type="button" className="outline-button team-row-action" aria-label={`退出队伍：${team.name}`} onClick={() => setDeleteTarget({ kind: "leave", id: team.id, title: team.name })}>退出队伍</button>}
              </div>
            </div>;
          })}</div> : <EmptyState title="还没有队伍" description="可以创建自己的队伍，或使用邀请码加入。" />}
          <div className="team-actions-grid">
            <form className="form-panel compact-form" onSubmit={createTeam} noValidate><h3>创建队伍</h3><label className="form-field"><span>赛事</span><select value={selectedCompetitionId} onChange={(event) => setCompetitionId(event.target.value)} required>{competitions.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label className="form-field"><span>队伍名称</span><input value={teamName} onChange={(event) => setTeamName(event.target.value)} required /></label><button className="outline-button" disabled={!selectedCompetitionId || (Boolean(competitionTeam) && !rulesExempt)}><Plus size={15} />创建</button>{competitionRules && <p>本场规则：{competitionRules}{rulesExempt && "（评委与管理员不受此限制）"}。</p>}{competitionTeam && !rulesExempt && <p>你在这场比赛里已经有队伍「{competitionTeam.name}」。每场比赛每人只能加入一支队伍，想换队请先退出原队伍。</p>}</form>
            <form className="form-panel compact-form" onSubmit={joinTeam} noValidate><h3>加入队伍</h3><label className="form-field"><span>8 位邀请码</span><input value={inviteCode} onChange={(event) => setInviteCode(event.target.value.toUpperCase())} minLength={8} maxLength={8} required /></label><p>加入后即可和队友共享报名与作品记录。每场比赛每人只能加入一支队伍，已在本场比赛中时无法再加入另一支。</p><button className="outline-button"><TicketCheck size={15} />加入</button></form>
          </div>
          <FieldError>{error || competitionResource.error}</FieldError>
        </section>
        <section className="dashboard-section">
          <header className="section-header"><div><span className="eyebrow"><i />SUBMISSIONS</span><h2>我的作品</h2></div><Link href="/problems">从题库新建提交 <ArrowRight size={15} /></Link></header>
          {submissionResource.loading ? <PageLoading label="正在读取作品" /> : submissionResource.error ? <div role="alert">{submissionResource.error}<button type="button" onClick={() => void reloadSubmissions()}>重试</button></div> : !submissions.length ? <EmptyState title="还没有作品" description="进入具体题目后创建第一份 README 提交。" /> : <div className="submission-list">{submissions.map((submission) => { const isDraft = submission.status === "draft"; return <div key={submission.id}><Link href={isDraft ? `/submit/${submission.problem_slug}?submission=${submission.id}` : `/works/${submission.id}`}>
            <ClipboardCheck size={18} /><div><strong>{submission.title}</strong><span>{submission.problem_code} · {submission.team_name}</span></div><StatusPill tone={isDraft ? "warm" : "live"}>{isDraft ? "草稿" : "已正式提交"}</StatusPill><ArrowRight size={16} />
          </Link>{submission.status === "draft" && <button type="button" className="icon-button submission-delete" title="删除草稿作品" aria-label={`删除草稿作品 ${submission.title}`} onClick={() => setDeleteTarget({ kind: "submission", id: submission.id, title: submission.title })}><Trash2 size={15} /></button>}</div>; })}</div>}
        </section>
      </>
      {deleteTarget && selectedAction && (
        <ConfirmDialog
          open
          title={`${selectedAction.label}「${deleteTarget.title}」？`}
          description={selectedAction.description}
          confirmLabel={`确认${selectedAction.label}`}
          busyLabel={selectedAction.busyLabel}
          busy={deleting}
          error={deleteError}
          onCancel={() => { setDeleteTarget(null); setDeleteError(""); }}
          onConfirm={() => void remove()}
        />
      )}
      <ConfirmDialog open={Boolean(resourceNotice)} title="请联系赛事负责人" description={resourceNotice} confirmLabel="知道了" onCancel={() => setResourceNotice("")} onConfirm={() => setResourceNotice("")} />
    </AppShell>
  );
}
