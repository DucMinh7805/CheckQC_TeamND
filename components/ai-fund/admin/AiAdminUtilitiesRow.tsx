"use client";

import React from "react";
import { AiBillingPeriod, AiPaymentRecord } from "@/types";
import {
  AI_DRIVE_FOLDER_URL,
  ResolvedMemberPaymentRow,
  formatVnd,
} from "@/lib/ai-fund";
import {
  Activity,
  BellRing,
  CalendarCheck2,
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  MailWarning,
  Scale,
  SlidersHorizontal,
} from "lucide-react";
import { AiStatusBadge } from "../AiFundShared";

interface AiAdminUtilitiesRowProps {
  activePeriod: AiBillingPeriod;
  summary: {
    collected: number;
    packageCost: number;
  };
  memberRowsCount: number;
  missingEmailMembers: ResolvedMemberPaymentRow[];
  recentActivities: AiPaymentRecord[];
  unpaidCount: number;
  onExportCsv: () => void;
  onSelectMember: (name: string) => void;
  onOpenReminder: () => void;
  onOpenAutoReminder: () => void;
  onOpenPackageConfig: () => void;
}

export const AiAdminUtilitiesRow: React.FC<AiAdminUtilitiesRowProps> = ({
  activePeriod,
  summary,
  memberRowsCount,
  missingEmailMembers,
  recentActivities,
  unpaidCount,
  onExportCsv,
  onSelectMember,
  onOpenReminder,
  onOpenAutoReminder,
  onOpenPackageConfig,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Card A: Cân đối Tài chính & Kiểm tra Email biên lai */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-[14px] font-bold text-[#0C4A6E] dark:text-slate-100 flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
              <span>Cân đối Tài chính &amp; Email</span>
            </h3>
            <button
              type="button"
              onClick={onExportCsv}
              className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-slate-800 text-[11px] font-semibold text-[#0C4A6E] dark:text-sky-200 inline-flex items-center gap-1 transition cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Xuất CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Thực thu / Giá gói gốc
              </span>
              <strong className="text-sm font-extrabold text-[#0C4A6E] dark:text-white tabular-nums">
                {formatVnd(summary.collected)}
              </strong>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {" "}
                / {formatVnd(summary.packageCost)}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Chênh lệch chi trả gói
              </span>
              <strong
                className={`text-sm font-extrabold tabular-nums ${
                  summary.collected >= summary.packageCost
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {summary.collected >= summary.packageCost
                  ? summary.collected > summary.packageCost
                    ? `Dư +${formatVnd(summary.collected - summary.packageCost)}`
                    : "Đủ chi phí gói"
                  : `Thiếu ${formatVnd(summary.packageCost - summary.collected)}`}
              </strong>
            </div>
          </div>

          {missingEmailMembers.length > 0 ? (
            <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/70 text-xs flex items-start gap-2">
              <MailWarning className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  {missingEmailMembers.length} thành viên chưa có Email nhận biên lai
                </p>
                <p className="text-[11px] text-amber-800/90 dark:text-amber-300 mt-0.5">
                  {missingEmailMembers.map((m) => m.memberName).join(", ")} — Cần bổ sung tại Sheet Users để hệ thống gửi nhắc lịch và biên lai tự động.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 text-xs flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
              <span className="font-semibold">
                Toàn bộ {memberRowsCount} thành viên đã sẵn sàng Email nhận biên lai.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Card B: Nhật ký hoạt động & Tác vụ điều phối nhanh */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-[14px] font-bold text-[#0C4A6E] dark:text-slate-100 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
              <span>Nhật ký Thu &amp; Điều phối</span>
            </h3>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {recentActivities.length} giao dịch kỳ này
            </span>
          </div>

          {recentActivities.length === 0 ? (
            <div className="py-5 text-center rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
              Chưa có minh chứng hoặc giao dịch nào phát sinh trong Tháng {activePeriod.monthLabel}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentActivities.map((act) => {
                const badgeStatus =
                  act.status === "PAID" || act.status === "PENDING" || act.status === "REJECTED"
                    ? act.status
                    : "UNPAID";
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => onSelectMember(act.member_name)}
                    className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-1.5 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {act.member_name} — {formatVnd(act.amount)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {act.approved_at
                          ? `Duyệt lúc ${act.approved_at}`
                          : act.submitted_at
                          ? `Nộp bill lúc ${act.submitted_at}`
                          : "Cập nhật gần đây"}
                      </p>
                    </div>
                    <AiStatusBadge status={badgeStatus} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            disabled={unpaidCount === 0}
            onClick={onOpenReminder}
            className="h-8 px-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/75 dark:bg-amber-950/40 hover:bg-amber-100 disabled:opacity-45 text-xs font-semibold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <BellRing className="w-3.5 h-3.5" />
            Nhắc ngay ({unpaidCount})
          </button>
          <button
            type="button"
            onClick={onOpenAutoReminder}
            className="h-8 px-3 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100 text-xs font-semibold text-[#0369A1] dark:text-sky-300 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <CalendarCheck2 className="w-3.5 h-3.5" />
            Lịch nhắc một lần
          </button>
          <button
            type="button"
            onClick={onOpenPackageConfig}
            className="h-8 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0284C7]" />
            Chỉnh gói AI
          </button>
          <a
            href={AI_DRIVE_FOLDER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            Mở Drive
          </a>
        </div>
      </div>
    </div>
  );
};
