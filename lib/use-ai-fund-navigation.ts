"use client";

import { createContext, createElement, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";

/** Keep dialog parents in browser history so Android Back and UI Back agree. */
function useNavigationController() {
  const id = useId();
  const [screens, setScreens] = useState<string[]>([]);
  const current = useRef<string[]>([]);
  const pending = useRef(false);

  useEffect(() => {
    window.history.replaceState({ ...window.history.state, aiFundNavigation: { id, screens: [] } }, "");
    const onPop = (event: PopStateEvent) => {
      const saved = event.state?.aiFundNavigation;
      const next = saved?.id === id && Array.isArray(saved.screens) ? saved.screens : [];
      current.current = next;
      pending.current = false;
      setScreens(next);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [id]);

  const back = useCallback(() => {
    if (!current.current.length || pending.current) return;
    pending.current = true;
    window.history.back();
  }, []);

  const setOpen = useCallback((screen: string, open: boolean) => {
    if (pending.current) return;
    const previous = current.current;
    if (!open) {
      if (previous.at(-1) === screen) back();
      return;
    }
    if (previous.at(-1) === screen) return;
    const next = [...previous, screen];
    window.history.pushState({ ...window.history.state, aiFundNavigation: { id, screens: next } }, "");
    current.current = next;
    setScreens(next);
  }, [back, id]);

  return { active: screens.at(-1), contains: (screen: string) => screens.includes(screen), setOpen, back };
}

const NavigationContext = createContext<ReturnType<typeof useNavigationController> | null>(null);

export function AiFundNavigationProvider({ children }: { children: ReactNode }) {
  const navigation = useNavigationController();
  return createElement(NavigationContext.Provider, { value: navigation }, children);
}

export function useAiFundNavigation() {
  const navigation = useContext(NavigationContext);
  if (!navigation) throw new Error("Quỹ AI navigation provider is required");
  return navigation;
}
