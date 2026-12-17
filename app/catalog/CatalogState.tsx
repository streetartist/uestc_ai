"use client";

import { useState } from "react";
import { RotateCw } from "lucide-react";
import { StatusMascot } from "@/app/components/StatusMascot";
import type { MascotMood } from "@/app/lib/mascot";

type StateProps = {
  loading: boolean;
  error: string;
  reload: () => void;
  label: string;
  empty: string;
  onReset?: () => void;
  loadingMood?: MascotMood;
  emptyMood?: MascotMood;
};

export function CatalogState({ loading, error, reload, label, empty, onReset, loadingMood, emptyMood }: StateProps) {
  const [retrying, setRetrying] = useState(false);
  let mood: MascotMood = emptyMood ?? (onReset ? "not-found" : "empty");
  if (loading) mood = retrying ? "reconnect" : loadingMood ?? "searching";
  else if (error) mood = error.includes("连接") ? "offline" : "fixing";
  return <div className="catalog-state" role={error ? "alert" : "status"}>
    <StatusMascot mood={mood} />
    <p>{loading ? `正在读取${label}…` : error || empty}</p>
    {error && <button type="button" onClick={() => { setRetrying(true); reload(); }}><RotateCw size={15} />重新载入</button>}
    {!loading && !error && onReset && <button type="button" onClick={onReset}>清除搜索和筛选</button>}
  </div>;
}
