"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { AiBillingPeriod, AiPaymentStatus } from "@/types";
import { formatDueDateVi, formatRoleLabel } from "@/lib/ai-fund";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Calendar,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Sun,
} from "lucide-react";

export const AiStatusBadge: React.FC<{
  status: AiPaymentStatus | "ACTIVE";
  labelOverride?: string;
}> = ({ status, labelOverride }) => {
  const styles: Record<string, { label: string; cls: string }> = {
    PAID: {
      label: "Đã đóng",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80",
    },
    PENDING: {
      label: "Chờ duyệt",
      cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80",
    },
    REJECTED: {
      label: "Từ chối",
      cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80",
    },
    UNPAID: {
      label: "Chưa đóng",
      cls: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    },
    ACTIVE: {
      label: "Đang dùng",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80",
    },
  };
  const cfg = styles[status] || styles.UNPAID;
  return (
    <span
      className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${cfg.cls}`}
    >
      {labelOverride || cfg.label}
    </span>
  );
};

export const AiRoleBadge: React.FC<{ role?: string }> = ({ role }) => {
  const up = String(role || "").toUpperCase();
  let cls =
    "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80";
  if (up === "ADMIN") {
    cls =
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80";
  } else if (up === "QC") {
    cls =
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/80";
  }
  return (
    <span
      className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${cls}`}
    >
      {formatRoleLabel(role)}
    </span>
  );
};

export const AiAvatar: React.FC<{
  name: string;
  active?: boolean;
  size?: "sm" | "md";
}> = ({ name, active = false, size = "md" }) => {
  const clean = String(name || "?").trim();
  const initials = clean.slice(0, clean.includes(".") ? 2 : 1).toUpperCase();
  const sizeCls = size === "sm" ? "w-7 h-7 text-xs" : "w-8 h-8 text-xs";
  return (
    <div
      className={`${sizeCls} rounded-xl flex items-center justify-center font-bold flex-shrink-0 border transition ${
        active
          ? "bg-[#0284C7] text-white border-[#0284C7] dark:bg-[#3B82F6] dark:border-[#3B82F6]"
          : "bg-[#EFF6FF] text-[#0369A1] border-[#BAE6FD] dark:bg-slate-800 dark:text-sky-300 dark:border-slate-700"
      }`}
    >
      {initials}
    </div>
  );
};

interface AiFundHeaderProps {
  isAdmin: boolean;
  userName: string;
  userRole?: string;
  theme: "light" | "dark";
  toggleTheme: () => void;
  onRefresh: () => void;
  onLogout: () => void;
  isLoading: boolean;
  periods: AiBillingPeriod[];
  activePeriod: AiBillingPeriod | null;
  onSelectPeriod: (periodId: string) => void;
  onCreatePeriod?: () => void;
  memberPackageName?: string;
}

export async function downloadVietQrImage(qrSrc: string, filename = "VietQR_QuyAI.png"): Promise<boolean> {
  try {
    if (qrSrc.startsWith("data:")) {
      const a = document.createElement("a");
      a.href = qrSrc;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return true;
    }

    const res = await fetch(qrSrc);
    const contentType = res.headers.get("content-type") || "";
    const textOrBlob = contentType.includes("svg") ? await res.text() : await res.blob();

    if (typeof textOrBlob === "string") {
      // Convert SVG to crisp 600x600 PNG so phone gallery & banking apps always import it!
      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = 600;
          canvas.height = 600;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Canvas unavailable"));
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, 600, 600);
          ctx.drawImage(img, 24, 24, 552, 552);
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Blob failed"))), "image/png");
        };
        img.onerror = () => reject(new Error("SVG load failed"));
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(textOrBlob);
      });
      const url = URL.createObjectURL(pngBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return true;
    }

    const url = URL.createObjectURL(textOrBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch {
    if (typeof window !== "undefined") {
      window.open(qrSrc, "_blank", "noopener,noreferrer");
    }
    return false;
  }
}

export const AiFundHeader: React.FC<AiFundHeaderProps> = ({
  isAdmin,
  userName,
  userRole,
  theme,
  toggleTheme,
  onRefresh,
  onLogout,
  isLoading,
  periods,
  activePeriod,
  onSelectPeriod,
  onCreatePeriod,
  memberPackageName,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-[#1E293B]">
      <div className="max-w-[1780px] mx-auto px-2.5 sm:px-6 lg:px-8 py-2 sm:py-2.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
        {/* Row 1 on mobile / Left + utility on desktop */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 h-8 sm:h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-[13px] font-semibold text-slate-700 dark:text-slate-200 transition whitespace-nowrap flex-shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="sm:hidden">QC</span>
              <span className="hidden sm:inline">Web QC</span>
            </Link>

            <div className="h-4 sm:h-5 w-px bg-slate-200 dark:bg-slate-700 flex-shrink-0" />

            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 flex items-center justify-center flex-shrink-0 overflow-hidden shadow-2xs">
                <Image
                  src="/Logo Marvel Team.png"
                  alt="Marvel Team"
                  width={32}
                  height={32}
                  className="w-full h-full object-contain"
                />
              </div>
              <h1 className="font-bold text-[15px] sm:text-[18px] text-[#0C4A6E] dark:text-slate-100 tracking-tight whitespace-nowrap">
                <span className="sm:hidden">Quỹ AI</span>
                <span className="hidden sm:inline">Quỹ AI Hàng Tháng</span>
              </h1>
            </div>
          </div>

          {/* Mobile compact utilities (<md) */}
          <div className="flex md:hidden items-center gap-1.5 flex-shrink-0">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              title={theme === "light" ? "Chế độ tối" : "Chế độ sáng"}
              aria-label="Chuyển chế độ Sáng hoặc Tối"
              className="rounded-xl h-8 w-8 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90"
            >
              {theme === "light" ? (
                <Moon className="w-3.5 h-3.5 text-slate-600" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={onRefresh}
              disabled={isLoading}
              title="Làm mới dữ liệu"
              aria-label="Làm mới dữ liệu Quỹ AI"
              className="rounded-xl h-8 w-8 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-600 dark:text-slate-300 ${isLoading ? "animate-spin" : ""}`} />
            </Button>

            <AiAvatar name={userName} size="sm" />

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onLogout}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="rounded-xl h-8 w-8 text-slate-500 hover:text-rose-600 dark:text-slate-400"
            >
              <LogOut className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* Row 2 on mobile (<md): clean full-width Period + CTA bar; Desktop (md+) right inline group */}
        <div className="flex items-center justify-between md:justify-end gap-2">
          {periods.length > 0 && (
            <div className="flex-1 md:flex-initial inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 sm:h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#172033] min-w-0">
              <Calendar className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400 flex-shrink-0" />
              <select
                id="ai-fund-period-select"
                name="aiPeriodSelect"
                aria-label="Chọn đợt thu Quỹ AI"
                value={activePeriod?.id || ""}
                onChange={(e) => onSelectPeriod(e.target.value)}
                className="w-full md:w-auto bg-transparent text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100 outline-none cursor-pointer pr-1 truncate"
              >
                {periods.map((p) => {
                  const dueShort = p.dueDate ? ` (Hạn ${formatDueDateVi(p.dueDate).slice(0, 5)})` : "";
                  return (
                    <option key={p.id} value={p.id} className="bg-white dark:bg-slate-900">
                      Tháng {p.monthLabel}
                      {dueShort}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {isAdmin && onCreatePeriod && (
            <Button
              type="button"
              onClick={onCreatePeriod}
              className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-xs sm:text-[13px] h-8 sm:h-9 px-3 sm:px-3.5 whitespace-nowrap shadow-xs flex-shrink-0"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" />
              <span>Tạo đợt thu</span>
            </Button>
          )}

          {!isAdmin && memberPackageName && (
            <span className="inline-flex items-center px-2.5 sm:px-3 h-8 sm:h-9 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/50 text-[#0369A1] dark:text-sky-300 text-xs sm:text-[13px] font-semibold whitespace-nowrap flex-shrink-0">
              Gói: {memberPackageName}
            </span>
          )}

          {/* Desktop utilities (md+) */}
          <div className="hidden md:flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              title={theme === "light" ? "Chế độ tối" : "Chế độ sáng"}
              aria-label="Chuyển chế độ Sáng hoặc Tối"
              className="rounded-xl h-9 w-9 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90"
            >
              {theme === "light" ? (
                <Moon className="w-4 h-4 text-slate-600" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={onRefresh}
              disabled={isLoading}
              title="Làm mới dữ liệu"
              aria-label="Làm mới dữ liệu Quỹ AI"
              className="rounded-xl h-9 w-9 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90"
            >
              <RefreshCw className={`w-4 h-4 text-slate-600 dark:text-slate-300 ${isLoading ? "animate-spin" : ""}`} />
            </Button>

            <div className="flex items-center gap-2 pl-2 ml-0.5 border-l border-slate-200 dark:border-slate-700">
              <AiAvatar name={userName} size="sm" />
              <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                {isAdmin ? `${userName} (${formatRoleLabel(userRole)})` : userName}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onLogout}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="rounded-xl h-8 w-8 text-slate-500 hover:text-rose-600 dark:text-slate-400"
              >
                <LogOut className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
