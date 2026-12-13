"use client";
import { useState } from "react";
import { api, formatApiError, jsonBody } from "@/app/lib/api";
import { useApiResource } from "@/app/lib/useApiResource";
import { FieldError } from "@/app/components/ui";

type Access = { competition_id: string; locked: boolean; reviewers: Array<{ id: string; name: string; selected: boolean }> };

function AccessEditor({ data, reload, onChanged }: { data: Access; reload: () => Promise<void>; onChanged: () => Promise<void> }) {
  const [selected, setSelected] = useState(data.reviewers.filter(item => item.selected).map(item => item.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(lock?: boolean) {
    setBusy(true); setError("");
    try {
      if (lock === undefined) await api(`/manage/competitions/${data.competition_id}/reviewers`, { method: "PUT", ...jsonBody({ reviewers: selected.map(user_id => ({ user_id })) }) });
      else await api(`/manage/competitions/${data.competition_id}/review-lock`, { method: "PATCH", ...jsonBody({ locked: lock }) });
      await reload(); await onChanged();
    } catch (e) { setError(formatApiError(e)); } finally { setBusy(false); }
  }
  return <div><p>选中的评委可以查看本赛事提交、启动测评、导入结果及维护共享评分。管理员始终有权限。</p>
    <div className="review-access-list">{data.reviewers.map(item => <label key={item.id}><input type="checkbox" checked={selected.includes(item.id)} disabled={busy || data.locked} onChange={e => setSelected(current => e.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} />{item.name}</label>)}</div>
    <FieldError>{error}</FieldError><div className="review-action-row"><button className="outline-button" disabled={busy || data.locked} onClick={() => void save()}>保存评审权限</button><button className="text-button" disabled={busy} onClick={() => void save(!data.locked)}>{data.locked ? "解锁评审" : "锁定本场评审"}</button></div>
  </div>;
}

export function ReviewAccess({ competitions, onChanged }: { competitions: Array<{ id: string; name: string }>; onChanged: () => Promise<void> }) {
  const [chosen, setChosen] = useState("");
  const id = chosen || competitions[0]?.id;
  const resource = useApiResource<Access>(id ? `/review/access?competition_id=${id}` : null);
  return <details className="review-batch-import"><summary>赛事评审权限与锁定</summary>
    <label className="form-field"><span>赛事</span><select value={id ?? ""} onChange={e => setChosen(e.target.value)}>{competitions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    {resource.error && <FieldError>{resource.error}</FieldError>}
    {resource.data && <AccessEditor key={`${id}:${resource.data.locked}:${resource.data.reviewers.map(item => `${item.id}:${item.selected}`).join()}`} data={resource.data} reload={resource.reload} onChanged={onChanged} />}
  </details>;
}
