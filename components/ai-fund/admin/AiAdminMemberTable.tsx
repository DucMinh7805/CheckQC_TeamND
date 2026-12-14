"use client";

import React from "react";
import { AiBillingPeriod } from "@/types";
import {
  ResolvedMemberPaymentRow,
  buildTransferContent,
  formatVnd,
} from "@/lib/ai-fund";
import { Button } from "@/components/ui/button";
import { ChevronRight, Lock } from "lucide-react";
import { AiAvatar, AiRoleBadge, AiStatusBadge } from "../AiFundShared";

export type AiMemberStatusFilter = "ALL" | "PENDING" | "PAID" | "UNPAID";

interface AiAdminMemberTableProps {
  activePeriod: AiBillingPeriod | null;
  hasPackageConfig: boolean;
  filteredRows: ResolvedMemberPaymentRow[];
  selectedMemberName: string;
  statusFilter: AiMemberStatusFilter;
  counts: {
    all: number;
    pending: number;
    paid: number;
    unpaid: number;
  };
  onFilterChange: (filter: AiMemberStatusFilter) => void;
  onSelectMember: (name: string, openMobileSheet?: boolean) => void;
  onOpenReminder: () => void;
  onOpenFirstSetup: () => void;
}

export const AiAdminMemberTable: React.FC<AiAdminMemberTableProps> = ({
  activePeriod,
  hasPackageConfig,
  filteredRows,
  selectedMemberName,
  statusFilter,
  counts,
  onFilterChange,
  onSelectMember,
  onOpenReminder,
  onOpenFirstSetup,
}) => {
  return (
    <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-bold text-[#0C4A6E] dark:text-slate-100">
            {activePeriod
              ? `Danh sách đóng tiền Tháng ${activePeriod.monthLabel}`
              : "Danh sách đóng tiền"}
          </h2>
          {activePeriod?.status === "CLOSED" && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
              <Lock className="w-3 h-3" /> Đã chốt
            </span>
          )}
        </div>

        {/* Filter pills */}
        <div className="flex items-center gap-1 flex-wrap bg-[#F8FAFC] dark:bg-[#172033] p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
          {(
            [
              { id: "ALL", label: `Tất cả (${counts.all})` },
              { id: "PENDING", label: `Chờ duyệt (${counts.pending})` },
              { id: "PAID", label: `Đã đóng (${counts.paid})` },
              { id: "UNPAID", label: `Chưa đóng (${counts.unpaid})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                statusFilter === f.id
                  ? "bg-[#0F172A] dark:bg-[#3B82F6] text-white shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {!activePeriod ? (
        <div className="p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Chưa có đợt thu nào được mở.
          </p>
          <Button
            type="button"
            onClick={onOpenFirstSetup}
            className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold h-9 px-4"
          >
            {hasPackageConfig ? "+ Tạo đợt thu đầu tiên" : "Thiết lập Gói AI trước"}
          </Button>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Không có thành viên nào ở mục lọc này.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-[#172033] border-b border-slate-200/80 dark:border-slate-700/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Thành viên</th>
                  <th className="py-2.5 px-3 text-right">Số tiền</th>
                  <th className="py-2.5 px-3">Nội dung chuyển khoản</th>
                  <th className="py-2.5 px-3 text-center">Trạng thái</th>
                  <th className="py-2.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {filteredRows.map((row) => {
                  const isSelected =
                    selectedMemberName.toLowerCase() === row.memberName.toLowerCase();
                  const ckContent = buildTransferContent(
                    row.memberName,
                    activePeriod.monthLabel
                  );
                  return (
                    <tr
                      key={row.memberName}
                      onClick={() => onSelectMember(row.memberName)}
                      className={`cursor-pointer transition ${
                        isSelected
                          ? "bg-[#F0F9FF] dark:bg-[#172554]/50 border-l-[3px] border-l-[#0284C7] dark:border-l-[#3B82F6]"
                          : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40 border-l-[3px] border-l-transparent"
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <AiAvatar name={row.memberName} active={isSelected} size="sm" />
                          <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {row.memberName}
                          </span>
                          <AiRoleBadge role={row.role} />
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        <span>{formatVnd(row.amount)}</span>
                        {row.expectedAmount !== undefined &&
                          row.expectedAmount > 0 &&
                          row.amount !== row.expectedAmount && (
                            <span className="block text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                              Mức gói mới: {formatVnd(row.expectedAmount)}
                            </span>
                          )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
                        {ckContent}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <AiStatusBadge status={row.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {row.status === "PENDING" ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                            Duyệt bill <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        ) : row.status === "PAID" ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] dark:text-sky-400">
                            Biên lai <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        ) : (
                          <div
                            className="inline-flex items-center gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onSelectMember(row.memberName, true)}
                              className="px-2.5 py-1 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/50 text-[#0369A1] dark:text-sky-300 text-xs font-semibold hover:bg-sky-100 transition cursor-pointer"
                            >
                              Thu tiền
                            </button>
                            <button
                              type="button"
                              onClick={onOpenReminder}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
                            >
                              Nhắc
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Compact Cards (Zero horizontal overflow) */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRows.map((row) => {
              const isSelected =
                selectedMemberName.toLowerCase() === row.memberName.toLowerCase();
              return (
                <button
                  key={row.memberName}
                  type="button"
                  onClick={() => onSelectMember(row.memberName, true)}
                  className={`w-full text-left p-3 flex items-center justify-between gap-2.5 transition ${
                    isSelected
                      ? "bg-[#F0F9FF] dark:bg-[#172554]/50 border-l-[3px] border-l-[#0284C7]"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AiAvatar name={row.memberName} active={isSelected} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {row.memberName}
                        </span>
                        <AiRoleBadge role={row.role} />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {buildTransferContent(row.memberName, activePeriod.monthLabel)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatVnd(row.amount)}
                    </span>
                    <AiStatusBadge status={row.status} />
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
