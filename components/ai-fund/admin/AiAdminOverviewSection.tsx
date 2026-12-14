"use client";

import React from "react";
import {
  AiAutoReminderSchedule,
  AiBankSettings,
  AiBillingPeriod,
  AiPackageConfig,
} from "@/types";
import {
  AI_DRIVE_FOLDER_URL,
  computeEqualShare,
  formatBankDisplayLabel,
  formatDueDateVi,
  formatTransferMonth,
  formatVnd,
} from "@/lib/ai-fund";
import { Button } from "@/components/ui/button";
import {
  BellRing,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FolderOpen,
  QrCode,
  SlidersHorizontal,
  Trash2,
  Unlock,
  UserCheck,
  Users,
} from "lucide-react";
import { AiAvatar, AiStatusBadge } from "../AiFundShared";
import { AiDeadlineCalendarCard } from "../AiDeadlineCalendarCard";

interface AiAdminOverviewSectionProps {
  activePeriod: AiBillingPeriod | null;
  aiPackageConfig: AiPackageConfig | null;
  aiBankSettings: AiBankSettings;
  autoReminder?: AiAutoReminderSchedule | null;
  totalUsersCount: number;
  summary: {
    target: number;
    packageCost: number;
    collected: number;
    missing: number;
    percent: number;
  };
  counts: {
    all: number;
    paid: number;
    unpaid: number;
  };
  copiedStk: boolean;
  onCopyStk: () => void;
  onEditPeriod: (period: AiBillingPeriod) => void;
  onDeletePeriod: (period: AiBillingPeriod) => void;
  onTogglePeriodStatus: (period: AiBillingPeriod) => void;
  onOpenReminder: () => void;
  onOpenAutoReminder: () => void;
  onOpenPackageConfig: () => void;
  onOpenBankModal: () => void;
  onOpenQrDialog: () => void;
}

export const AiAdminOverviewSection: React.FC<AiAdminOverviewSectionProps> = ({
  activePeriod,
  aiPackageConfig,
  aiBankSettings,
  autoReminder,
  totalUsersCount,
  summary,
  counts,
  copiedStk,
  onCopyStk,
  onEditPeriod,
  onDeletePeriod,
  onTogglePeriodStatus,
  onOpenReminder,
  onOpenAutoReminder,
  onOpenPackageConfig,
  onOpenBankModal,
  onOpenQrDialog,
}) => {
  const sampleTransferNote = `[Tên] - Tien AI ${formatTransferMonth(activePeriod?.monthLabel || "12/2026")}`;
  const bankDisplayLabel = formatBankDisplayLabel(aiBankSettings.bankCode, aiBankSettings.bankName);
  const equalSlotAmount = aiPackageConfig
    ? computeEqualShare(aiPackageConfig.monthlyCost, aiPackageConfig.members.length)
    : 0;

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          1. Tổng quan đợt thu — Gói AI &amp; Không gian nhận tiền
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-3 sm:gap-4 items-stretch">
        {/* Card 1: Tiến độ thu Quỹ AI */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-bold text-[#0C4A6E] dark:text-slate-200">
                Tiến độ thu Quỹ AI
              </span>
              <span className="px-2.5 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-[#0284C7] dark:text-sky-300 text-xs font-bold tabular-nums">
                {summary.percent}%
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/70 dark:border-slate-700/70 space-y-2">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-[22px] font-extrabold text-[#0C4A6E] dark:text-white tabular-nums tracking-tight leading-none">
                  {formatVnd(summary.collected)}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  / {formatVnd(summary.target)} ({counts.paid}/{counts.all} người)
                </span>
              </div>

              <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0284C7] dark:bg-[#3B82F6] transition-all duration-500"
                  style={{ width: `${summary.percent}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs gap-2 pt-0.5">
              <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                Còn thiếu:{" "}
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatVnd(summary.missing)}
                </strong>
                {summary.packageCost > 0 && summary.packageCost !== summary.target && (
                  <span className="text-slate-400"> (Gói: {formatVnd(summary.packageCost)})</span>
                )}
              </span>

              {activePeriod && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditPeriod(activePeriod)}
                    title="Sửa đợt thu"
                    aria-label="Sửa đợt thu"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#0284C7] hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePeriod(activePeriod)}
                    title="Xóa đợt thu"
                    aria-label="Xóa đợt thu"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={!activePeriod || counts.unpaid === 0}
              onClick={onOpenReminder}
              className="rounded-xl h-8.5 text-xs font-semibold border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 whitespace-nowrap"
            >
              <BellRing className="w-3.5 h-3.5 mr-1.5 text-amber-600 dark:text-amber-400" />
              Nhắc đóng ({counts.unpaid})
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!activePeriod}
              onClick={() => activePeriod && onTogglePeriodStatus(activePeriod)}
              className="rounded-xl h-8.5 text-xs font-semibold border-sky-200 dark:border-sky-800 text-[#0369A1] dark:text-sky-300 bg-sky-50/50 dark:bg-sky-950/30 hover:bg-sky-50 whitespace-nowrap"
            >
              {activePeriod?.status === "CLOSED" ? (
                <>
                  <Unlock className="w-3.5 h-3.5 mr-1.5" />
                  Mở lại đợt
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                  Chốt đợt
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Card 2 (Redesigned): Gói AI & Thông số gọn sạch */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-[14px] text-[#0C4A6E] dark:text-slate-100 truncate">
                {aiPackageConfig ? `Gói ${aiPackageConfig.packageName}` : "Chưa có Gói AI"}
              </span>
              {aiPackageConfig && <AiStatusBadge status="ACTIVE" />}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenPackageConfig}
              className="rounded-xl h-8 px-2.5 text-xs font-semibold border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 mr-1 text-[#0284C7] dark:text-sky-400" />
              Cấu hình
            </Button>
          </div>

          {aiPackageConfig ? (
            <div className="space-y-3 flex-1 flex flex-col justify-center">
              {/* Hero chi phí & mức chia */}
              <div className="px-3.5 py-3 rounded-xl bg-gradient-to-r from-[#F0F9FF] via-[#F8FAFC] to-white dark:from-[#172554]/50 dark:via-[#172033] dark:to-[#172033] border border-sky-200/70 dark:border-slate-700/80 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                    Giá gói hàng tháng
                  </span>
                  <span className="text-[20px] font-extrabold text-[#0C4A6E] dark:text-white tabular-nums tracking-tight leading-tight block">
                    {formatVnd(aiPackageConfig.monthlyCost)}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-700 text-[11px] font-bold text-[#0284C7] dark:text-sky-300 tabular-nums whitespace-nowrap shadow-2xs">
                  {aiPackageConfig.splitMode === "EQUAL"
                    ? `Chia đều (${formatVnd(equalSlotAmount)})`
                    : "Admin tự định"}
                </span>
              </div>

              {/* 3 dòng thông số key-value gọn nhẹ */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="py-1.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <UserCheck className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                    Chủ gói &amp; gia hạn
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white truncate">
                    {aiPackageConfig.owner || "Admin"} ({aiPackageConfig.renewalDay || "Ngày 25"})
                  </span>
                </div>

                <div className="py-1.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <Users className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400" />
                    Thành viên gói
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-1.5">
                      {aiPackageConfig.members.slice(0, 4).map((m) => (
                        <AiAvatar key={m} name={m} size="sm" />
                      ))}
                    </div>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {aiPackageConfig.members.length}/{totalUsersCount}
                    </span>
                  </div>
                </div>

                <div className="pt-1.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <CalendarCheck2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    Nhắc tự động
                  </span>
                  <button
                    type="button"
                    onClick={onOpenAutoReminder}
                    className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                      autoReminder?.enabled && autoReminder.scheduledDate
                        ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 hover:bg-amber-100"
                        : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    {autoReminder?.enabled && autoReminder.scheduledDate
                      ? `Bật (${formatDueDateVi(autoReminder.scheduledDate)})`
                      : "Chưa đặt lịch"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-dashed border-slate-300 dark:border-slate-700 text-center gap-2">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Thiết lập gói mua để tự chia tiền &amp; chọn nhân sự đóng quỹ.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={onOpenPackageConfig}
                className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold h-8"
              >
                Thiết lập Gói AI
              </Button>
            </div>
          )}
        </div>

        {/* Card 3: Không gian Tài khoản nhận tiền & QR */}
        <div className="bg-gradient-to-br from-[#F0F9FF] via-white to-[#F8FAFC] dark:from-[#172554]/45 dark:via-[#111827] dark:to-[#172033] rounded-2xl border-2 border-[#BAE6FD] dark:border-[#1D4ED8]/50 shadow-[0_2px_10px_rgba(2,132,199,0.08)] p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[14px] text-[#0C4A6E] dark:text-sky-200 flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
              Nơi nhận tiền &amp; VietQR
            </span>
            <span className="px-2.5 py-0.5 rounded-lg bg-[#0284C7] text-white text-xs font-bold whitespace-nowrap">
              {bankDisplayLabel}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-white/95 dark:bg-[#0F172A]/85 border border-sky-200/80 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-800 text-xs flex-1 flex flex-col justify-evenly">
            <div className="pb-2 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Số tài khoản</span>
              <button
                type="button"
                onClick={onCopyStk}
                className="inline-flex items-center gap-1.5 font-extrabold text-[14px] text-[#0C4A6E] dark:text-white tabular-nums hover:text-[#0284C7] transition cursor-pointer"
                title="Sao chép số tài khoản"
              >
                <span>{aiBankSettings.accountNumber}</span>
                {copiedStk ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400" />
                )}
              </button>
            </div>
            <div className="py-2 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Nội dung CK</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                {sampleTransferNote}
              </span>
            </div>
            <div className="pt-2 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Chủ TK</span>
              <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                {aiBankSettings.accountName || "Chưa đặt tên"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            <Button
              type="button"
              onClick={onOpenQrDialog}
              className="rounded-xl h-8.5 px-2 text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] dark:bg-[#3B82F6] text-white whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5 mr-1" />
              Mở QR
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onOpenBankModal}
              className="rounded-xl h-8.5 px-2 text-xs font-semibold border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5 mr-1 text-[#0284C7] dark:text-sky-400" />
              Sửa QR
            </Button>
            <a
              href={AI_DRIVE_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-xl h-8.5 px-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5 mr-1 text-amber-600 dark:text-amber-400" />
              Drive
            </a>
          </div>
        </div>

        {/* Card 4 (Top-Right): Lịch hẹn thu, gia hạn & Trigger nhắc tự động */}
        <AiDeadlineCalendarCard
          isAdmin
          compact
          monthLabel={activePeriod?.monthLabel || "12/2026"}
          dueDate={activePeriod?.dueDate}
          renewalDay={aiPackageConfig?.renewalDay}
          scheduledRemindDate={autoReminder?.scheduledDate}
          autoReminderEnabled={Boolean(autoReminder?.enabled)}
          isPeriodClosed={activePeriod?.status === "CLOSED"}
          unpaidCount={counts.unpaid}
          onEditDeadline={activePeriod ? () => onEditPeriod(activePeriod) : undefined}
          onScheduleAutoRemind={onOpenAutoReminder}
        />
      </div>
    </section>
  );
};
