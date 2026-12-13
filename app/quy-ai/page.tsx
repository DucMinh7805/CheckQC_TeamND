"use client";

import React, { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { AuthScreen } from "@/components/AuthScreen";
import { AiAdminView } from "@/components/ai-fund/AiAdminView";
import { AiMemberView } from "@/components/ai-fund/AiMemberView";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Eye, LogOut, Moon, Sun } from "lucide-react";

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
      <div className="min-h-screen w-full flex items-center justify-center bg-[#f6f8fb] dark:bg-slate-950">
        <div className="w-7 h-7 rounded-full border-2 border-teal-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen />;
  }

  const effectiveRole = impersonatedRole || currentUser.role;
  const isAdmin = String(effectiveRole).toUpperCase() === "ADMIN";

  return (
    <div className="min-h-screen bg-[#f6f8fb] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
              <Image
                src="/Logo Marvel Team.png"
                alt="Marvel Team Logo"
                width={28}
                height={28}
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-bold text-[15px] text-slate-900 dark:text-white tracking-tight truncate">
              Quỹ AI
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                isAdmin
                  ? "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {isAdmin ? "Admin" : currentUser.role === "QC" ? "QC" : "Nội dung"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAdminPreviewMember((v) => !v)}
                className="rounded-xl text-xs font-semibold h-8 px-3 border-slate-200 dark:border-slate-700 hidden sm:inline-flex gap-1.5"
              >
                <Eye className="w-3.5 h-3.5 text-teal-600" />
                <span>{adminPreviewMember ? "Góc nhìn Admin" : "Xem như thành viên"}</span>
              </Button>
            )}

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Web QC</span>
            </Link>

            <Button
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label="Đổi giao diện Sáng / Tối"
              className="rounded-xl h-8 w-8 border-slate-200 dark:border-slate-700"
            >
              {theme === "light" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
            </Button>

            <div className="hidden md:flex items-center pl-2.5 ml-0.5 border-l border-slate-200 dark:border-slate-800 text-[13px] font-semibold text-slate-700 dark:text-slate-200">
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

      {/* Main Content */}
      <main>{isAdmin && !adminPreviewMember ? <AiAdminView /> : <AiMemberView />}</main>
    </div>
  );
}
