"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { postAppData } from "./api";

/** Retry only idempotent package/source sync. Never retry email or payment actions. */
export function useAiPackageSync(userName: string) {
  const key = `ai-package-sync:${userName}`;
  const [pending, setPending] = useState(() => { try { return localStorage.getItem(key) === "pending"; } catch { return false; } });
  const [attempt, setAttempt] = useState(0);
  const running = useRef(false);
  const sync = useCallback(async () => {
    if (running.current) return false;
    running.current = true;
    try {
      await postAppData({ action: "AI_SYNC_PACKAGE_CATALOG" });
      localStorage.removeItem(key);
      setPending(false);
      setAttempt(0);
      return true;
    } catch {
      setPending(true);
      setAttempt(value => value + 1);
      return false;
    } finally { running.current = false; }
  }, [key]);
  const enqueue = useCallback(async () => {
    try { localStorage.setItem(key, "pending"); } catch {}
    setPending(true);
    setAttempt(0);
    return sync();
  }, [key, sync]);
  useEffect(() => {
    if (!pending) return;
    const onOnline = () => { void sync(); };
    window.addEventListener("online", onOnline);
    const timer = attempt < 4 ? setTimeout(onOnline, [1000, 3000, 10000, 30000][attempt] || 30000) : undefined;
    return () => { clearTimeout(timer); window.removeEventListener("online", onOnline); };
  }, [pending, attempt, sync]);
  return { pending, enqueue, retry: sync };
}
