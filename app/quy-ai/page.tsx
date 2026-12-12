"use client";

import React, { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { AuthScreen } from "@/components/AuthScreen";
import { AiAdminView } from "@/components/ai-fund/AiAdminView";
import { AiMemberView } from "@/components/ai-fund/AiMemberView";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Eye, LogOut, Moon, Sun, Wallet } from "lucide-react";

const emptySubscribe = () => () => {};

export default function QuyAiPage() {
  const { currentUser, impersonatedRole, logout, theme, toggleTheme } = useApp();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [adminPreviewMember, setAdminPreviewMember] = useState<boolean>(false);

  if (!isMounted) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#f4f7fb] dark:bg-slate-950">
        <div className="w-8 h-8 rounded-full border-3 border-teal-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen />;
  }

  const effectiveRole = impersonatedRole || currentUser.role;
  const isAdmin = String(effectiveRole).toUpperCase() === "ADMIN";

  return (
    <div className="min-h-screen bg-[#f4f7fb] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
              <Image
                src="/Logo Marvel Team.png"
                alt="Marvel Team Logo"
                width={32}
                height={32}
                className="w-full h-full object-contain rounded-lg"
              />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-black text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                <Wallet className="w-4 h-4 text-teal-600 flex-shrink-0" />
                <span>Quỹ AI Marvel Team</span>
              </span>
              <Badge
                variant="outline"
                className={
                  isAdmin
                    ? "bg-rose-50 text-rose-700 border-rose-200 text-[10px] font-black"
                    : "bg-teal-50 text-teal-700 border-teal-200 text-[10px] font-black"
                }
              >
                {isAdmin ? "Admin" : currentUser.role === "QC" ? "QC" : "Nội Dung"}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAdminPreviewMember((v) => !v)}
                className="rounded-xl text-xs font-bold h-8 hidden sm:inline-flex"
              >
                <Eye className="w-3.5 h-3.5 mr-1 text-teal-600" />
                {adminPreviewMember ? "Quay lại góc nhìn Admin" : "Xem thử góc nhìn ND"}
              </Button>
            )}

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Web QC chính</span>
            </Link>

            <Button
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label="Đổi giao diện Sáng / Tối"
              className="rounded-xl h-8 w-8"
            >
              {theme === "light" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
            </Button>

            <div className="hidden md:flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-800 text-xs font-bold">
              <span>{currentUser.name}</span>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="rounded-xl h-8 w-8 text-slate-500 hover:text-rose-600"
            >
              <LogOut className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content: tách biệt hoàn toàn quyền Admin và ND */}
      <main>{isAdmin && !adminPreviewMember ? <AiAdminView /> : <AiMemberView />}</main>
    </div>
  );
}
