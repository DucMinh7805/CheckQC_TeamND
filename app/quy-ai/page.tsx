"use client";

import React, { useSyncExternalStore } from "react";
import { useApp } from "@/context/AppContext";
import { AiFundNavigationProvider } from "@/lib/use-ai-fund-navigation";
import { AuthScreen } from "@/components/AuthScreen";
import { AiAdminView } from "@/components/ai-fund/AiAdminView";
import { AiMemberView } from "@/components/ai-fund/AiMemberView";

const emptySubscribe = () => () => {};

export default function QuyAiPage() {
  const { currentUser, impersonatedRole } = useApp();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isMounted) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#EEF3F8] dark:bg-[#0B1120]">
        <div className="w-7 h-7 rounded-full border-2 border-[#0284C7] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen />;
  }

  const effectiveRole = impersonatedRole || currentUser.role;
  const isAdmin = String(effectiveRole).toUpperCase() === "ADMIN";

  return <AiFundNavigationProvider>{isAdmin ? <AiAdminView /> : <AiMemberView />}</AiFundNavigationProvider>;
}
