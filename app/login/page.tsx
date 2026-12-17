"use client";
import { FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, GraduationCap, KeyRound, LockKeyhole } from "lucide-react";
import { LabShell } from "@/app/home/LabShell";
import { StatusMascot } from "@/app/components/StatusMascot";
import { EmailCodeField } from "@/app/components/EmailCodeField";
import { useSession } from "@/app/components/SessionProvider";
import { FieldError } from "@/app/components/ui";
import { api, formatApiError, jsonBody } from "@/app/lib/api";
import { validateForm } from "@/app/lib/formValidation";
import { accountRedirect } from "../lib/accountRedirect";
const subscribeToHydration = () => () => undefined;
type Mode = "login" | "register" | "reset";
const labels: Record<Mode, string> = { login: "欢迎回来", register: "创建账户", reset: "找回密码" };
const studentEmailSuffix = "@std.uestc.edu.cn";

function RegistrationGuide() {
  return <dl className="registration-guide" id="registration-guide" aria-label="注册说明">
    <div>
      <dt><GraduationCap size={18} aria-hidden="true" />成电教育邮箱<span>免邀请码</span></dt>
      <dd>使用 <bdi>{studentEmailSuffix}</bdi> 学生邮箱，填写学号并完成邮箱验证。</dd>
    </div>
    <div>
      <dt><KeyRound size={17} aria-hidden="true" />其他邮箱<span>需邀请码</span></dt>
      <dd>请先向社团管理员获取 12 位一次性邀请码。</dd>
    </div>
  </dl>;
}

export default function LoginPage() {
  const searchParams = useSearchParams();
  const { user, loading, refresh } = useSession();
  const initialMode = searchParams.get("mode");
  const [mode, setMode] = useState<Mode>(initialMode === "reset" || initialMode === "register" ? initialMode : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const ready = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const campusEmail = mode === "register" && email.trim().toLowerCase().endsWith(studentEmailSuffix);
  const externalEmail = mode === "register" && email.includes("@") && !campusEmail;
  const returnTo = searchParams.get("next");
  useEffect(() => {
    if (!loading && user && mode === "login" && returnTo) {
      const target = accountRedirect(returnTo);
      if (target !== "/dashboard") window.location.replace(target);
    }
  }, [loading, user, mode, returnTo]);
  function switchMode(next: Mode) { setMode(next); setError(""); setNotice(""); setCode(""); setPassword(""); setConfirmation(""); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (submitting || validateForm(event.currentTarget)) return;
    if (mode !== "login" && password !== confirmation) { setError("两次输入的密码不一致。"); return; }
    setSubmitting(true);
    try {
      await api(`/auth/${mode === "reset" ? "reset-password" : mode}`, { method: "POST", ...jsonBody(mode === "login" ? { email, password } : mode === "reset" ? { email, verification_code: code, new_password: password, confirm_password: confirmation } : { email, password, confirm_password: confirmation, name, student_number: campusEmail ? studentNumber.trim() : undefined, verification_code: code, invite_code: inviteCode }) });
      if (mode === "reset") { switchMode("login"); setNotice("密码已重置，请使用新密码登录。"); return; }
      await refresh();
      const next = searchParams.get("next");
      window.location.assign(accountRedirect(next));
    } catch (failure) { setError(formatApiError(failure)); }
    finally { setSubmitting(false); }
  }
  return <LabShell pageTitle={mode === "login" ? "登录" : labels[mode]}>
    <section className="lab-wrap site-page auth-layout">
      <header key={mode}>
        <StatusMascot mood={mode === "login" ? "morning" : mode === "register" ? "yay" : "thinking"} />
        <h1>{labels[mode]}</h1>
        {mode === "login" ? <p>登录 UESTC AI 社，继续你的探索。</p>
          : mode === "register" ? <p>两种注册方式都需要完成邮箱验证。</p>
          : <p>通过注册邮箱验证身份，设置新密码。</p>}
      </header>
      <form className="auth-form" data-mode={mode} onSubmit={submit} noValidate>
        <fieldset className="auth-fields" disabled={!ready || submitting}>
        <div className="segmented-control" role="group" aria-label="账户操作">
          {(["login", "register"] as const).map((item) => (
            <button key={item} type="button" aria-pressed={mode === item} className={mode === item ? "selected" : ""} onClick={() => switchMode(item)}>
              {item === "login" ? "登录" : "注册"}
            </button>
          ))}
        </div>
        {mode !== "reset" && <RegistrationGuide />}
        {mode === "register" && <label className="form-field"><span>姓名或昵称</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} autoComplete="name" required /></label>}
        <label className="form-field">
          <span>邮箱</span>
          <input type="email" aria-label="邮箱" aria-describedby={mode === "register" ? "registration-guide" : undefined}
            value={email} onChange={(event) => { setEmail(event.target.value); setCode(""); }} autoComplete="email" maxLength={255} required />
          {campusEmail && <small className="registration-exempt" role="status">已识别为成电教育邮箱，无需填写邀请码。</small>}
        </label>
        {campusEmail && <label className="form-field"><span>学号</span><input aria-label="学号" name="student_number" value={studentNumber} onChange={(event) => setStudentNumber(event.target.value)} inputMode="numeric" pattern="[0-9]+" maxLength={32} autoComplete="off" placeholder="请输入真实学号" required /><small>学号单独填写，无需与邮箱前缀一致。</small></label>}
        {externalEmail && <label className="form-field">
          <span>注册邀请码</span>
          <input aria-label="注册邀请码" placeholder="输入管理员提供的 12 位邀请码" value={inviteCode}
            onChange={(event) => setInviteCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} minLength={12} maxLength={12} required />
          <small>请先填写邀请码，再点击「发送邮件验证码」。</small>
        </label>}
        <label className="form-field"><span>{mode === "reset" ? "新密码" : "密码"}</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} maxLength={128} required /><small>8～128 个字符</small></label>
        {mode !== "login" && <><label className="form-field"><span>确认密码</span><input type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required /></label><EmailCodeField key={`${mode}-${email}`} email={email} purpose={mode} inviteCode={inviteCode} value={code} onChange={setCode} /></>}
        <FieldError>{error}</FieldError>
        {notice && <p className="inline-alert" role="status">{notice}</p>}
        <button className="primary-button form-submit" disabled={submitting}>
          <LockKeyhole size={16} />{submitting ? "正在处理" : mode === "login" ? "进入工作台" : mode === "reset" ? "重置密码" : "创建账户"}<ArrowRight size={16} />
        </button>
        {mode === "login" && <button type="button" className="text-button" onClick={() => switchMode("reset")}>忘记密码？通过邮箱找回</button>}
        </fieldset>
      </form>
    </section>
  </LabShell>;
}
