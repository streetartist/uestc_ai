"use client";

import { useEffect, useId, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { getThemePreference, setThemePreference, startThemeSync, subscribeThemePreference } from "@/app/lib/theme";

const choices = [
  { value: "light", label: "浅色模式", icon: Sun },
  { value: "system", label: "跟随系统", icon: Monitor },
  { value: "dark", label: "深色模式", icon: Moon },
] as const;

export function ThemeController() {
  useEffect(startThemeSync, []);
  return null;
}

export function ThemeSwitch() {
  const group = useId();
  const preference = useSyncExternalStore(subscribeThemePreference, getThemePreference, () => "system" as const);
  return <div className="theme-switch" role="radiogroup" aria-label="外观模式">
    <span className="theme-switch-thumb" aria-hidden="true" />
    {choices.map(({ value, label, icon: Icon }) => <label className="theme-switch-option" data-mode={value} title={label} key={value}>
      <input type="radio" name={`appearance-${group}`} value={value} checked={preference === value} aria-label={label}
        onChange={() => setThemePreference(value)} />
      <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
    </label>)}
  </div>;
}
