"use client";

import { useState, type Dispatch, type SetStateAction } from "react";

function prefix(scope: string) {
  let user = "";
  try { user = JSON.parse(sessionStorage.getItem("qc_auth") || localStorage.getItem("qc_auth") || "{}").name || ""; } catch {}
  return `ai-draft:${user}:${scope}:`;
}

/** Persist only user-entered form values, separately for each record and signed-in user. */
export function useAiDraftState<T>(scope: string, field: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = sessionStorage.getItem(prefix(scope) + field);
      if (saved !== null) return JSON.parse(saved) as T;
    } catch {}
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });
  const update: Dispatch<SetStateAction<T>> = next => {
    const resolved = typeof next === "function" ? (next as (previous: T) => T)(value) : next;
    try { sessionStorage.setItem(prefix(scope) + field, JSON.stringify(resolved)); } catch {}
    setValue(resolved);
  };
  return [value, update];
}

export function clearAiDraft(scope: string) {
  try {
    const keyPrefix = prefix(scope);
    Object.keys(sessionStorage).filter(key => key.startsWith(keyPrefix)).forEach(key => sessionStorage.removeItem(key));
  } catch {}
}
